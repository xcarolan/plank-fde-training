// Entry point for the database MCP server over stdio (see .mcp.json):
//   npx tsx src/mcp/db-stdio.ts
// stdout carries the protocol, so anything else must go to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { createDbServer } from "@/mcp/db-server";
import { isPostgresUrl } from "@/lib/db";
import { loginProblem, openReadOnlyDb } from "@/mcp/read-only-db";

// The project compiles .ts as CommonJS, which has no top-level await.
async function main() {
  const db = await openReadOnlyDb(config.mcpDatabaseUrl);
  // On Postgres, refuse a login that could write, such as the app's own
  // DATABASE_URL login when MCP_DATABASE_URL isn't set. (A PGlite snapshot
  // is a private copy, so its built-in superuser can't harm the app's data.)
  if (isPostgresUrl(config.mcpDatabaseUrl)) {
    const problem = await loginProblem(db);
    if (problem) {
      await db.close().catch(() => {});
      throw new Error(problem);
    }
  }
  const server = createDbServer(db);

  // A client exiting can fire more than one of these; close only once.
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await server.close().catch(() => {});
    await db.close().catch(() => {});
    process.exit(0);
  };
  process.stdin.on("close", shutdown);
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await server.connect(new StdioServerTransport());
  console.error("workbot-db MCP server ready (read-only)");
}

main().catch((error) => {
  console.error("workbot-db MCP server failed to start:", error);
  process.exit(1);
});
