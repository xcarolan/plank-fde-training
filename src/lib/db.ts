import { mkdir } from "node:fs/promises";
import postgres from "postgres";
import { config } from "@/lib/config";
import { schema } from "@/lib/schema";

type Run = (text: string, params: unknown[]) => Promise<object[]>;

// Kept on globalThis so every module instance (and dev hot reloads) share one
// connection, or one embedded database.
const store = globalThis as typeof globalThis & {
  __workbotDb?: Promise<Run>;
};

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
    // memory:// keeps the database in memory (tests); otherwise it lives on disk.
    let dataDir = "memory://";
    if (!url.startsWith("memory://")) {
      try {
        await mkdir(".data", { recursive: true });
        dataDir = ".data/pg";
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
  return run;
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
