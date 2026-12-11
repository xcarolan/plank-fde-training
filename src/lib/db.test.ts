import { describe, expect, it } from "vitest";
import { databaseIsUp, isPostgresUrl, query, sslFor } from "@/lib/db";

describe("isPostgresUrl", () => {
  it.each([
    ["postgres://user:pw@host:5432/db", true],
    ["postgresql://host/db", true],
    ["memory://", false],
    ["./.data/pglite", false],
    ["mysql://host/db", false],
  ])("%s → %s", (url, expected) => {
    expect(isPostgresUrl(url)).toBe(expected);
  });
});

describe("sslFor", () => {
  it.each([
    ["postgres://u@db.example.com/app", "require"],
    ["postgres://u@10.0.0.5:5432/app", "require"],
    ["postgres://u@localhost:5432/app", false],
    ["postgres://u@127.0.0.1/app", false],
    ["postgres://u@[::1]/app", false],
    ["postgres://u@db.example.com/app?sslmode=disable", undefined],
    ["postgres://u@localhost/app?sslmode=require", undefined],
  ])("%s → %s", (url, expected) => {
    expect(sslFor(url)).toBe(expected);
  });
});

describe("query (embedded PGlite)", () => {
  it("passes values as parameters and returns rows", async () => {
    const rows = await query<{ a: string; n: number }>(
      "SELECT $1::text AS a, $2::int + 1 AS n",
      ["it's", 41],
    );
    expect(rows).toEqual([{ a: "it's", n: 42 }]);
  });

  it("creates the requests table", async () => {
    const rows = await query("SELECT count(*)::int AS n FROM requests");
    expect(rows).toEqual([{ n: expect.any(Number) }]);
  });

  it("rejects bad SQL", async () => {
    await expect(query("SELEC 1")).rejects.toThrow();
  });
});

describe("databaseIsUp", () => {
  it("is true when the database answers", async () => {
    expect(await databaseIsUp()).toBe(true);
  });
});
