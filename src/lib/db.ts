import postgres from "postgres";
import { config } from "@/lib/config";

type Run = (text: string, params: unknown[]) => Promise<object[]>;

// Kept on globalThis so every module instance (and dev hot reloads) share one
// connection, or one embedded database.
const store = globalThis as typeof globalThis & {
  __workbotDb?: Promise<Run>;
};

const SCHEMA = `
  create table if not exists requests (
    id uuid primary key default gen_random_uuid(),
    seq bigint generated always as identity,
    title text not null,
    details text not null default '',
    team text not null,
    priority text not null,
    status text not null default 'Open',
    created_at timestamptz not null default now()
  )
`;

async function connect(): Promise<Run> {
  const url = config.databaseUrl;
  let run: Run;

  if (/^postgres(ql)?:\/\//.test(url)) {
    const sql = postgres(url, { max: 5, connect_timeout: 5 });
    run = (text, params) =>
      sql.unsafe(text, params as never[]) as Promise<object[]>;
  } else {
    // Loaded only when it is needed, so a real database never pays for it.
    const { PGlite } = await import("@electric-sql/pglite");
    const pglite = new PGlite();
    run = async (text, params) =>
      (await pglite.query<object>(text, params)).rows;
  }

  await run(SCHEMA, []);
  return run;
}

/**
 * Runs one SQL statement with `$1`, `$2`… parameters and returns its rows.
 * Uses postgres.js for a `postgres://` DATABASE_URL and an embedded PGlite
 * database otherwise.
 */
export async function query<Row extends object = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<Row[]> {
  store.__workbotDb ??= connect();
  let run: Run;
  try {
    run = await store.__workbotDb;
  } catch (error) {
    // Don't remember a failed connection: the next call tries again.
    store.__workbotDb = undefined;
    throw error;
  }
  return (await run(text, params)) as Row[];
}
