import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  loginProblem,
  openReadOnlyDb,
  readOnlyPGlite,
  type ReadOnlyDb,
} from "@/mcp/read-only-db";

// A fingerprint of every file in a directory, to show it wasn't touched.
function fingerprint(dir: string): string {
  const hash = createHash("sha256");
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const file = path.join(d, name);
      if (statSync(file).isDirectory()) walk(file);
      else hash.update(file).update(readFileSync(file));
    }
  };
  walk(dir);
  return hash.digest("hex");
}

describe("firstRows", () => {
  let pglite: PGlite;
  let db: ReadOnlyDb;
  beforeAll(async () => {
    pglite = await PGlite.create("memory://");
    await pglite.exec("CREATE TABLE t (n int); INSERT INTO t VALUES (1)");
    db = readOnlyPGlite(pglite);
  });
  afterAll(() => pglite.close());

  it("fetches only the rows asked for", async () => {
    const rows = await db.firstRows(
      "SELECT n FROM generate_series(1, 1000000) AS n",
      3,
    );
    expect(rows).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
  });

  it.each([
    ["a trailing semicolon", "SELECT 1 AS one;  ", [{ one: 1 }]],
    ["a CTE", "WITH x AS (SELECT 2 AS two) SELECT * FROM x", [{ two: 2 }]],
    [
      "SHOW, which a cursor can't hold",
      "SHOW transaction_read_only",
      [{ transaction_read_only: "on" }],
    ],
  ])("runs a statement with %s", async (_label, sql, expected) => {
    expect(await db.firstRows(sql, 10)).toEqual(expected);
  });

  it.each([
    [
      "a write inside a CTE",
      "WITH d AS (DELETE FROM t RETURNING *) SELECT * FROM d",
    ],
    ["a second statement", "SELECT 1; DELETE FROM t"],
    ["a cursor escape", "SELECT 1; COMMIT; DELETE FROM t"],
  ])("refuses %s", async (_label, sql) => {
    await expect(db.firstRows(sql, 10)).rejects.toThrow();
    expect(
      (await pglite.query("SELECT count(*)::int AS n FROM t")).rows,
    ).toEqual([{ n: 1 }]);
  });
});

describe("opening a PGlite directory", () => {
  let dir: string;
  beforeAll(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "workbot-test-"));
    const app = await PGlite.create(dir);
    await app.exec("CREATE TABLE t (n int); INSERT INTO t VALUES (7)");
    await app.close();
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("reads a copy and leaves the app's files alone", async () => {
    const before = fingerprint(dir);
    const db = await openReadOnlyDb(dir);
    expect(await db.run("SELECT n FROM t")).toEqual([{ n: 7 }]);
    await db.close();
    expect(fingerprint(dir)).toBe(before);
  });

  it("removes its copy on close", async () => {
    const copies = () =>
      readdirSync(tmpdir()).filter((name) => name.startsWith("workbot-mcp-"))
        .length;
    const start = copies();
    const db = await openReadOnlyDb(`file://${dir}`);
    expect(copies()).toBe(start + 1);
    await db.close();
    expect(copies()).toBe(start);
  });

  it("refuses a directory that doesn't exist, without creating it", async () => {
    const missing = path.join(dir, "nope");
    await expect(openReadOnlyDb(missing)).rejects.toThrow(
      /no PGlite data directory/,
    );
    expect(existsSync(missing)).toBe(false);
  });
});

describe("loginProblem", () => {
  it("refuses a superuser", async () => {
    const pglite = await PGlite.create("memory://");
    try {
      expect(await loginProblem(readOnlyPGlite(pglite))).toMatch(
        /^The database login "postgres" is a superuser, .*Set MCP_DATABASE_URL/,
      );
    } finally {
      await pglite.close();
    }
  });

  const fake = (row: Record<string, unknown>): ReadOnlyDb => ({
    run: async <T>() => [row] as T[],
    firstRows: async () => [],
    close: async () => {},
  });
  const readOnly = {
    name: "reader",
    superuser: false,
    can_create: false,
    can_write: false,
    risky_roles: [],
  };

  it("accepts a login that can only read", async () => {
    expect(await loginProblem(fake(readOnly))).toBeNull();
  });

  it("names every way a login could do harm", async () => {
    expect(
      await loginProblem(
        fake({
          ...readOnly,
          can_write: true,
          risky_roles: ["pg_read_server_files"],
        }),
      ),
    ).toMatch(
      /"reader" can write to tables, is a member of pg_read_server_files\./,
    );
  });
});
