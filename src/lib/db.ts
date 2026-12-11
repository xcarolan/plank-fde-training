import { mkdir } from "node:fs/promises";
import postgres from "postgres";
import { config } from "@/lib/config";
import { schema } from "@/lib/schema";

type Run = (text: string, params: unknown[]) => Promise<object[]>;

/** Which database is in use: a server, PGlite on disk, or PGlite in memory. */
export type DatabaseKind = "postgres" | "pglite" | "memory";

type Connection = { run: Run; kind: DatabaseKind };

// Kept on globalThis so every module instance (and dev hot reloads) share one
// connection, or one embedded database.
const store = globalThis as typeof globalThis & {
  __workbotDb?: Promise<Connection>;
};

export function isPostgresUrl(url: string): boolean {
  return /^postgres(ql)?:\/\//.test(url);
}

async function connect(): Promise<Connection> {
  const url = config.databaseUrl;
  let run: Run;
  let kind: DatabaseKind;

  if (isPostgresUrl(url)) {
    const sql = postgres(url, { max: 5, connect_timeout: 5 });
    run = (text, params) =>
      sql.unsafe(text, params as never[]) as Promise<object[]>;
    kind = "postgres";
  } else {
    // Loaded only when it is needed, so a real database never pays for it.
    const { PGlite } = await import("@electric-sql/pglite");
    // memory:// keeps the database in memory (tests); otherwise it lives on disk.
    kind = "memory";
    let dataDir = "memory://";
    if (!url.startsWith("memory://")) {
      try {
        await mkdir(".data", { recursive: true });
        dataDir = ".data/pg";
        kind = "pglite";
      } catch (error) {
        // A read-only filesystem (a serverless host): data won't survive a restart.
        console.warn(
          "Can't write .data/pg, using an in-memory database",
          error,
        );
      }
    }
    const pglite = new PGlite(dataDir);
    run = async (text, params) =>
      (await pglite.query<object>(text, params)).rows;
  }

  for (const statement of schema) await run(statement, []);
  return { run, kind };
}

async function connection(): Promise<Connection> {
  store.__workbotDb ??= connect();
  try {
    return await store.__workbotDb;
  } catch (error) {
    // Don't remember a failed connection: the next call tries again.
    store.__workbotDb = undefined;
    throw error;
  }
}

/**
 * Runs one SQL statement with `$1`, `$2`… parameters and returns its rows.
 * Uses postgres.js for a `postgres://` DATABASE_URL, an in-memory PGlite for
 * `memory://`, and an embedded PGlite in `.data/pg` otherwise.
 */
export async function query<Row extends object = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<Row[]> {
  const { run } = await connection();
  return (await run(text, params)) as Row[];
}

/** Which database the app is using, connecting first if it hasn't yet. */
export async function databaseKind(): Promise<DatabaseKind> {
  return (await connection()).kind;
}
