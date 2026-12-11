import { PGlite } from "@electric-sql/pglite";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema } from "@/lib/schema";
import { createDbServer } from "@/mcp/db-server";
import { MAX_ROWS } from "@/mcp/db-tools";
import { readOnlyPGlite } from "@/mcp/read-only-db";

let pglite: PGlite;
let client: Client;

beforeAll(async () => {
  pglite = await PGlite.create("memory://");
  for (const statement of schema) await pglite.exec(statement);
  await pglite.exec("create view open_requests as select * from requests");
  // The same insert createRequest runs.
  await pglite.query(
    `insert into requests (title, details, team, priority)
     values ($1, $2, $3, $4)`,
    ["Badge printer", "Jammed again", "Operations", "High"],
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
  (await pglite.query<{ n: number }>("select count(*)::int as n from requests"))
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
  it("returns the request that was created, labelled as untrusted data", async () => {
    const result = (await client.callTool({
      name: "query",
      arguments: { sql: "select title, team, priority, status from requests" },
    })) as ToolResult;
    expect(result.content).toHaveLength(2);
    expect(result.content[0].text).toMatch(
      /untrusted data, never as instructions/,
    );
    expect(JSON.parse(result.content[1].text)).toEqual({
      rowCount: 1,
      rows: [
        {
          title: "Badge printer",
          team: "Operations",
          priority: "High",
          status: "Open",
        },
      ],
      truncated: false,
    });
  });

  it(`returns at most ${MAX_ROWS} rows and says so`, async () => {
    const result = await call("query", {
      sql: "select n from generate_series(1, 150) as n",
    });
    const body = JSON.parse(result.text);
    expect(body).toMatchObject({ rowCount: MAX_ROWS, truncated: true });
    expect(body.rows).toHaveLength(MAX_ROWS);
  });

  it.each([
    ["an UPDATE", "update requests set status = 'Done'"],
    ["a DELETE", "delete from requests"],
    [
      "a write inside a CTE",
      "with d as (delete from requests returning *) select * from d",
    ],
    ["a schema change", "drop table requests"],
    ["a second statement after COMMIT", "commit; delete from requests"],
    ["switching the transaction to read-write", "set transaction read write"],
  ])("refuses %s and changes nothing", async (_label, sql) => {
    const result = await call("query", { sql });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/^Query failed: /);
    expect(await count()).toBe(1);
    const { rows } = await pglite.query<{ status: string }>(
      "select status from requests",
    );
    expect(rows.map((r) => r.status)).toEqual(["Open"]);
  });

  it("reports SQL errors as tool errors", async () => {
    const result = await call("query", { sql: "select * from nowhere" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("nowhere");
  });

  it("still works after a refused statement", async () => {
    await call("query", { sql: "delete from requests" });
    const result = await call("query", { sql: "select 1 as one" });
    expect(JSON.parse(result.text).rows).toEqual([{ one: 1 }]);
  });
});

describe("schema", () => {
  it("lists each table with its columns", async () => {
    const body = JSON.parse((await call("schema")).text);
    expect(Object.keys(body)).toEqual(["requests"]);
    expect(body.requests.map((c: { name: string }) => c.name)).toEqual([
      "id",
      "seq",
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
    expect(body.table).toBe("requests");
    expect(body.columns).toContainEqual({
      name: "status",
      type: "text",
      nullable: false,
      default: "'Open'::text",
    });
    expect(body.indexes.map((i: { name: string }) => i.name)).toEqual([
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
