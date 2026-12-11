import type { PGlite } from "@electric-sql/pglite";
import { isPostgresUrl, sslFor } from "@/lib/db";

export type Row = Record<string, unknown>;

/** A database connection that can only read. */
export type ReadOnlyDb = {
  run<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
};

// Every statement runs alone in a READ ONLY transaction that is always rolled
// back. This query comes first in it: once a query has run, Postgres refuses
// `SET TRANSACTION READ WRITE`, and the timeout stops a runaway query.
const LOCK_IN = "SELECT set_config('statement_timeout', '5000', true)";

/**
 * Opens a read-only connection to a postgres:// URL, or to a PGlite data
 * directory otherwise. Statements go over the extended protocol, so a string
 * holding several statements (`COMMIT; DELETE …`) is refused, not run.
 */
export async function openReadOnlyDb(url: string): Promise<ReadOnlyDb> {
  if (isPostgresUrl(url)) {
    const { default: postgres } = await import("postgres");
    const sql = postgres(url, {
      max: 1,
      idle_timeout: 60,
      connect_timeout: 5,
      ssl: sslFor(url),
      onnotice: () => {},
    });
    return {
      run: <T extends Row>(text: string, params: unknown[] = []) =>
        sql.begin("read only", async (tx) => {
          await tx.unsafe(LOCK_IN);
          const rows = await tx.unsafe(text, params as never[], {
            simple: false,
          });
          return [...rows] as unknown as T[];
        }) as Promise<T[]>,
      close: () => sql.end({ timeout: 1 }),
    };
  }
  const { PGlite: Embedded } = await import("@electric-sql/pglite");
  return readOnlyPGlite(await Embedded.create(url));
}

/** Wraps an open PGlite database so it can only be read. */
export function readOnlyPGlite(db: PGlite): ReadOnlyDb {
  return {
    run: <T extends Row>(text: string, params: unknown[] = []) =>
      // transaction() holds the connection, so concurrent calls can't interleave.
      db.transaction(async (tx) => {
        await tx.query("SET TRANSACTION READ ONLY");
        await tx.query(LOCK_IN);
        try {
          return (await tx.query<T>(text, params)).rows;
        } finally {
          await tx.rollback();
        }
      }),
    close: () => db.close(),
  };
}
