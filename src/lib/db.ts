import type { PGlite } from "@electric-sql/pglite";
import type { Sql } from "postgres";
import { config } from "@/lib/config";

type Row = Record<string, unknown>;
type Runner = (text: string, params: readonly unknown[]) => Promise<Row[]>;

// Run once per database, before the first query. Safe to run again.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS requests (
    seq        bigserial   NOT NULL,
    id         text        PRIMARY KEY,
    title      text        NOT NULL,
    details    text        NOT NULL DEFAULT '',
    team       text        NOT NULL CHECK (team IN ('Operations', 'Support', 'Finance')),
    priority   text        NOT NULL CHECK (priority IN ('Low', 'Normal', 'High')),
    status     text        NOT NULL CHECK (status IN ('Open', 'In Progress', 'Done')),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS requests_newest ON requests (seq DESC);
`;

export function isPostgresUrl(url: string): boolean {
  return /^postgres(ql)?:\/\//.test(url);
}

async function connect(url: string): Promise<Runner> {
  if (isPostgresUrl(url)) {
    const { default: postgres } = await import("postgres");
    const sql: Sql = postgres(url, {
      max: 10,
      // Fail fast when the server is unreachable, so health checks answer.
      connect_timeout: 5,
      onnotice: () => {},
    });
    try {
      await sql.unsafe(SCHEMA);
    } catch (error) {
      await sql.end({ timeout: 1 }).catch(() => {});
      throw error;
    }
    return (text, params) =>
      sql.unsafe(text, params as never[]) as unknown as Promise<Row[]>;
  }
  const { PGlite: Embedded } = await import("@electric-sql/pglite");
  const db: PGlite = await Embedded.create(url);
  await db.exec(SCHEMA);
  return async (text, params) =>
    (await db.query<Row>(text, params as unknown[])).rows;
}

// Kept on globalThis so every module instance (and dev hot reloads) share one
// connection. A failed connection is forgotten, so the next query retries.
const shared = globalThis as typeof globalThis & {
  __workbotDb?: Promise<Runner>;
};

function runner(): Promise<Runner> {
  shared.__workbotDb ??= connect(config.databaseUrl).catch((error) => {
    shared.__workbotDb = undefined;
    throw error;
  });
  return shared.__workbotDb;
}

/**
 * Runs one parameterised SQL statement and returns its rows. Values go in
 * `params` as $1, $2, …, never into `text`.
 */
export async function query<T extends Row = Row>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const run = await runner();
  return (await run(text, params)) as T[];
}

/** Whether the database answers a trivial query. Never throws. */
export async function databaseIsUp(): Promise<boolean> {
  try {
    await query("SELECT 1");
    return true;
  } catch (error) {
    console.error("Database health check failed", error);
    return false;
  }
}
