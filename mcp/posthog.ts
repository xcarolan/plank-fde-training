// Entry point for the PostHog MCP server over stdio:
//   npm run mcp:posthog
// stdout carries the protocol, so anything else must go to stderr.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { posthogServer } from "@/mcp/posthog";

// The project compiles .ts as CommonJS, which has no top-level await.
async function main() {
  if (!config.posthogPersonalKey || !config.posthogProjectId) {
    throw new Error(
      "set POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID (through MCP_POSTHOG_API_KEY and MCP_POSTHOG_PROJECT_ID in .mcp.json)",
    );
  }
  const server = posthogServer({
    host: config.posthogApiHost,
    projectId: config.posthogProjectId,
    apiKey: config.posthogPersonalKey,
  });

  // A client exiting can fire more than one of these; close only once.
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    await server.close().catch(() => {});
    process.exit(0);
  };
  process.stdin.on("close", shutdown);
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await server.connect(new StdioServerTransport());
  console.error("workbot-posthog MCP server ready (read-only)");
}

main().catch((error) => {
  console.error("workbot-posthog MCP server failed to start:", error);
  process.exit(1);
});
