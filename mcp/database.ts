// Entry point for the database MCP server over stdio:
//   npm run mcp:db
// stdout carries the protocol, so anything else must go to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { isPostgresUrl } from "@/lib/db";
import { createDbServer } from "@/mcp/db-server";
import { loginProblem, openReadOnlyDb } from "@/mcp/read-only-db";

// The app keeps its embedded database here when DATABASE_URL is not set.
const EMBEDDED_DIR = ".data/pg";

// The project compiles .ts as CommonJS, which has no top-level await.
async function main() {
  const url = config.databaseUrl || EMBEDDED_DIR;
  const db = await openReadOnlyDb(url);
  // On Postgres, refuse a login that could write. (A PGlite snapshot is a
  // private copy, so its built-in superuser can't harm the app's data.)
  if (isPostgresUrl(url)) {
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
