import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { isPostgresUrl } from "@/lib/db";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1", ""]);

/**
 * The TLS setting for a postgres:// URL. An `sslmode` in the URL wins; a local
 * server needs none; any other host must use TLS.
 */
function sslFor(url: string): "require" | false | undefined {
  const { hostname, searchParams } = new URL(url);
  if (searchParams.has("sslmode")) return undefined;
  return LOCAL_HOSTS.has(hostname) ? false : "require";
}

export type Row = Record<string, unknown>;

/** A database connection that can only read. */
export type ReadOnlyDb = {
  run<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /**
   * Runs one statement and returns at most `limit` of its rows, without
   * loading the rest, so a huge result can't exhaust memory.
   */
  firstRows(text: string, limit: number): Promise<Row[]>;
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
 *
 * A PGlite directory is copied first and the copy is opened: PGlite allows
 * one process per directory, and opening the app's own files while it runs
 * could corrupt them. The server sees the data as it was at start-up.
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
      firstRows: (text: string, limit: number) =>
        sql.begin("read only", async (tx) => {
          await tx.unsafe(LOCK_IN);
          const rows: Row[] = [];
          // A cursor fetches `limit` rows; breaking out closes it.
          for await (const batch of tx
            .unsafe(text, [], { simple: false })
            .cursor(limit)) {
            rows.push(...(batch as Row[]));
            break;
          }
          return rows;
        }) as Promise<Row[]>,
      close: () => sql.end({ timeout: 1 }),
    };
  }

  const { PGlite: Embedded } = await import("@electric-sql/pglite");
  if (url.startsWith("memory://")) {
    return readOnlyPGlite(await Embedded.create(url));
  }
  const source = url.replace(/^file:\/\//, "");
  if (!existsSync(source)) {
    throw new Error(`There is no PGlite data directory at ${source}.`);
  }
  const snapshot = mkdtempSync(path.join(tmpdir(), "workbot-mcp-"));
  const removeSnapshot = () =>
    rmSync(snapshot, { recursive: true, force: true });
  try {
    cpSync(source, snapshot, { recursive: true });
    const db = readOnlyPGlite(await Embedded.create(snapshot));
    return {
      ...db,
      close: async () => {
        try {
          await db.close();
        } finally {
          removeSnapshot();
        }
      },
    };
  } catch (error) {
    removeSnapshot();
    throw error;
  }
}

// Statements a cursor can hold. Anything else (SHOW, EXPLAIN) runs plainly.
const CURSORABLE = /^\s*(select|with|values|table)\b/i;

/** Wraps an open PGlite database so it can only be read. */
export function readOnlyPGlite(db: PGlite): ReadOnlyDb {
  // transaction() holds the connection, so concurrent calls can't interleave.
  const readOnly = <T>(
    body: (
      tx: Parameters<Parameters<PGlite["transaction"]>[0]>[0],
    ) => Promise<T>,
  ) =>
    db.transaction(async (tx) => {
      await tx.query("SET TRANSACTION READ ONLY");
      await tx.query(LOCK_IN);
      try {
        return await body(tx);
      } finally {
        await tx.rollback();
      }
    });
  return {
    run: <T extends Row>(text: string, params: unknown[] = []) =>
      readOnly(async (tx) => (await tx.query<T>(text, params)).rows),
    firstRows: (text: string, limit: number) =>
      readOnly(async (tx) => {
        if (!CURSORABLE.test(text)) {
          return (await tx.query<Row>(text)).rows.slice(0, limit);
        }
        // Still one statement: DECLARE wraps the caller's text, and the
        // extended protocol refuses a second one after it.
        await tx.query(
          `DECLARE mcp_rows NO SCROLL CURSOR FOR ${text.replace(/[\s;]+$/, "")}`,
        );
        return (await tx.query<Row>(`FETCH ${Math.trunc(limit)} FROM mcp_rows`))
          .rows;
      }),
    close: () => db.close(),
  };
}

/**
 * Why this login is unsafe for the MCP server, or null if it can only read.
 * The read-only transaction stops ordinary writes, but a superuser or a member
 * of the server-file roles could still reach outside it (COPY TO PROGRAM,
 * pg_read_file), so the login itself must be read-only.
 */
export async function loginProblem(db: ReadOnlyDb): Promise<string | null> {
  const [role] = await db.run<{
    name: string;
    superuser: boolean;
    can_create: boolean;
    can_write: boolean;
    risky_roles: string[];
  }>(
    `SELECT current_user AS name,
            r.rolsuper AS superuser,
            has_database_privilege(current_database(), 'CREATE')
              OR has_schema_privilege('public', 'CREATE') AS can_create,
            EXISTS (
              SELECT 1 FROM information_schema.tables t
              WHERE t.table_schema NOT IN ('pg_catalog', 'information_schema')
                AND has_table_privilege(
                  format('%I.%I', t.table_schema, t.table_name),
                  'INSERT, UPDATE, DELETE, TRUNCATE')
            ) AS can_write,
            ARRAY(
              SELECT x FROM unnest(ARRAY['pg_execute_server_program',
                'pg_read_server_files', 'pg_write_server_files',
                'pg_signal_backend']) AS x
              WHERE pg_has_role(current_user, x, 'MEMBER')
            ) AS risky_roles
     FROM pg_roles r WHERE r.rolname = current_user`,
  );
  if (!role) return "Could not read this login's privileges.";
  const reasons = [
    role.superuser && "is a superuser",
    role.can_create && "can create objects",
    role.can_write && "can write to tables",
    role.risky_roles.length > 0 &&
      `is a member of ${role.risky_roles.join(", ")}`,
  ].filter(Boolean);
  return reasons.length === 0
    ? null
    : `The database login "${role.name}" ${reasons.join(", ")}. Point DATABASE_URL at a login that can only read.`;
}
