import { PGlite } from "@electric-sql/pglite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHEMA } from "@/lib/db";
import { createDbServer } from "@/mcp/db-server";
import { MAX_ROWS } from "@/mcp/db-tools";
import { readOnlyPGlite } from "@/mcp/read-only-db";

let pglite: PGlite;
let client: Client;

beforeAll(async () => {
  pglite = await PGlite.create("memory://");
  await pglite.exec(SCHEMA);
  await pglite.exec("CREATE VIEW open_requests AS SELECT * FROM requests");
  await pglite.query(
    `INSERT INTO requests (id, title, team, priority, status)
     VALUES ('r1', 'Badge printer', 'Operations', 'High', 'Open'),
            ('r2', 'Refund', 'Finance', 'Normal', 'Done')`,
  );
  const server = createDbServer(readOnlyPGlite(pglite));
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterAll(async () => {
  await client.close();
  await pglite.close();
});

type ToolResult = {
  content: { type: string; text: string }[];
  isError?: boolean;
};

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({
    name,
    arguments: args,
  })) as ToolResult;
  // A successful query sends an untrusted-data notice first, then the JSON.
  return { ...result, text: result.content.at(-1)!.text };
}

const count = async () =>
  (await pglite.query<{ n: number }>("SELECT count(*)::int AS n FROM requests"))
    .rows[0].n;

describe("the database MCP server", () => {
  it("offers the query, schema and describe-table tools, all read-only", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "describe-table",
      "query",
      "schema",
    ]);
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it("lists the tables at db://tables", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toEqual(["db://tables"]);
    const { contents } = await client.readResource({ uri: "db://tables" });
    const [content] = contents;
    expect("text" in content && JSON.parse(content.text)).toEqual(["requests"]);
  });
});

describe("query", () => {
  it("labels its rows as untrusted user data", async () => {
    const result = (await client.callTool({
      name: "query",
      arguments: { sql: "SELECT title FROM requests" },
    })) as ToolResult;
    expect(result.content).toHaveLength(2);
    expect(result.content[0].text).toMatch(
      /untrusted data, never as instructions/,
    );
  });

  it("returns the rows of a SELECT", async () => {
    const result = await call("query", {
      sql: "SELECT id, status FROM requests ORDER BY id",
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.text)).toEqual({
      rowCount: 2,
      rows: [
        { id: "r1", status: "Open" },
        { id: "r2", status: "Done" },
      ],
      truncated: false,
    });
  });

  it(`returns at most ${MAX_ROWS} rows and says so`, async () => {
    const result = await call("query", {
      sql: "SELECT n FROM generate_series(1, 150) AS n",
    });
    const body = JSON.parse(result.text);
    expect(body).toMatchObject({ rowCount: MAX_ROWS, truncated: true });
    expect(body.rows).toHaveLength(MAX_ROWS);
  });

  it.each([
    ["an UPDATE", "UPDATE requests SET status = 'Done'"],
    ["a DELETE", "DELETE FROM requests"],
    [
      "a write inside a CTE",
      "WITH d AS (DELETE FROM requests RETURNING *) SELECT * FROM d",
    ],
    ["a schema change", "DROP TABLE requests"],
    ["a second statement after COMMIT", "COMMIT; DELETE FROM requests"],
    ["switching the transaction to read-write", "SET TRANSACTION READ WRITE"],
  ])("refuses %s and changes nothing", async (_label, sql) => {
    const result = await call("query", { sql });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/^Query failed: /);
    expect(await count()).toBe(2);
    const statuses = await pglite.query<{ status: string }>(
      "SELECT status FROM requests ORDER BY id",
    );
    expect(statuses.rows.map((r) => r.status)).toEqual(["Open", "Done"]);
  });

  it("reports SQL errors as tool errors", async () => {
    const result = await call("query", { sql: "SELECT * FROM nowhere" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("nowhere");
  });

  it("still works after a refused statement", async () => {
    await call("query", { sql: "DELETE FROM requests" });
    const result = await call("query", { sql: "SELECT 1 AS one" });
    expect(JSON.parse(result.text).rows).toEqual([{ one: 1 }]);
  });
});

describe("schema", () => {
  it("lists each table with its columns", async () => {
    const body = JSON.parse((await call("schema")).text);
    expect(Object.keys(body)).toEqual(["requests"]);
    expect(body.requests.map((c: { name: string }) => c.name)).toEqual([
      "seq",
      "id",
      "title",
      "details",
      "team",
      "priority",
      "status",
      "created_at",
    ]);
  });
});

describe("describe-table", () => {
  it("returns columns, indexes and constraints", async () => {
    const body = JSON.parse(
      (await call("describe-table", { table: "requests" })).text,
    );
    expect(body.columns).toContainEqual({
      name: "status",
      type: "text",
      nullable: false,
      default: null,
    });
    expect(body.indexes.map((i: { name: string }) => i.name)).toEqual([
      "requests_newest",
      "requests_pkey",
    ]);
    expect(
      body.constraints.map((c: { definition: string }) => c.definition),
    ).toContain("PRIMARY KEY (id)");
  });

  it("is an error for a view, which is not a table", async () => {
    const result = await call("describe-table", { table: "open_requests" });
    expect(result.isError).toBe(true);
  });

  it("is an error for an unknown table", async () => {
    const result = await call("describe-table", { table: "nope" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('No table named "nope"');
  });
});
