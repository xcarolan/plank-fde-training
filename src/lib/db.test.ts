import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const unsafe = vi.fn();
const postgres = vi.fn(() => ({ unsafe }));
vi.mock("postgres", () => ({ default: postgres }));

async function load(databaseUrl: string) {
  vi.resetModules();
  vi.doMock("@/lib/config", () => ({ config: { databaseUrl } }));
  return import("@/lib/db");
}

beforeEach(() => {
  delete (globalThis as { __workbotDb?: unknown }).__workbotDb;
  unsafe.mockReset().mockResolvedValue([]);
  postgres.mockClear();
});

afterEach(() => {
  delete (globalThis as { __workbotDb?: unknown }).__workbotDb;
});

describe("query", () => {
  it("uses postgres.js for a postgres:// URL", async () => {
    unsafe.mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 1 }]);
    const { query } = await load("postgres://user:pw@db.example/app");

    expect(await query("select $1::int as n", [1])).toEqual([{ n: 1 }]);
    expect(postgres).toHaveBeenCalledWith(
      "postgres://user:pw@db.example/app",
      expect.objectContaining({ max: 5 }),
    );
    expect(unsafe).toHaveBeenLastCalledWith("select $1::int as n", [1]);
  });

  it("uses embedded PGlite when there is no URL", async () => {
    const { query } = await load("memory://");

    expect(await query("select $1::int as n", [7])).toEqual([{ n: 7 }]);
    expect(postgres).not.toHaveBeenCalled();
  });

  it("creates the requests table once", async () => {
    const { query } = await load("memory://");
    await query("select 1");
    expect(await query("select count(*)::int as n from requests")).toEqual([
      { n: 0 },
    ]);
  });

  it("tries again after a failed connection", async () => {
    unsafe.mockRejectedValueOnce(new Error("connection refused"));
    const { query } = await load("postgres://db.example/app");

    await expect(query("select 1")).rejects.toThrow("connection refused");
    unsafe.mockResolvedValue([{ ok: true }]);
    expect(await query("select 1")).toEqual([{ ok: true }]);
  });

  it("keeps the embedded database in .data/pg without a URL", async () => {
    const { mkdtempSync, existsSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "workbot-db-"));
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      const { query } = await load("");
      await query(
        "insert into requests (title, team, priority) values ($1, $2, $3)",
        ["a", "IT", "Low"],
      );
      expect(existsSync(join(dir, ".data/pg"))).toBe(true);
    } finally {
      process.chdir(cwd);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("has a schema that is safe to run again", async () => {
    const { schema } = await import("@/lib/schema");
    const { query } = await load("memory://");
    await query("select 1");
    for (const statement of schema) await query(statement);
    expect(await query("select count(*)::int as n from requests")).toEqual([
      { n: 0 },
    ]);
  });

  it("falls back to memory when the disk can't be written", async () => {
    const { mkdtempSync, chmodSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "workbot-ro-"));
    chmodSync(dir, 0o555);
    const cwd = process.cwd();
    process.chdir(dir);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { query } = await load("");
      expect(await query("select 1 as n")).toEqual([{ n: 1 }]);
    } finally {
      process.chdir(cwd);
      chmodSync(dir, 0o755);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports which database it is using", async () => {
    const { databaseKind } = await load("memory://");
    expect(await databaseKind()).toBe("memory");
  });

  it("reports postgres for a postgres:// URL", async () => {
    const { databaseKind } = await load("postgres://db.example/app");
    expect(await databaseKind()).toBe("postgres");
  });
});
