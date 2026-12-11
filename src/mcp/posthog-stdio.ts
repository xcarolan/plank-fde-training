// Entry point for the PostHog MCP server over stdio (see .mcp.json):
//   npx tsx src/mcp/posthog-stdio.ts
// stdout carries the protocol, so anything else must go to stderr.
import { loadEnvConfig } from "@next/env";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// The project compiles .ts as CommonJS, which has no top-level await.
async function main() {
  // Load .env.local and friends the way Next.js does, before config reads
  // process.env. Its log goes to stderr so it can't corrupt the protocol.
  loadEnvConfig(process.cwd(), true, {
    info: (...args: unknown[]) => console.error(...args),
    error: (...args: unknown[]) => console.error(...args),
  });
  const { config } = await import("@/lib/config");
  const { createPostHogClient } = await import("@/mcp/posthog-client");
  const { createPostHogServer } = await import("@/mcp/posthog-server");

  const configured = Boolean(
    config.posthogPersonalApiKey && config.posthogProjectId,
  );
  const server = createPostHogServer(
    configured
      ? createPostHogClient({
          host: config.posthogApiHost,
          apiKey: config.posthogPersonalApiKey,
          projectId: config.posthogProjectId,
        })
      : null,
  );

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
  console.error(
    configured
      ? "workbot-posthog MCP server ready"
      : "workbot-posthog MCP server ready (not configured: tools will say what to set)",
  );
}

main().catch((error) => {
  console.error("workbot-posthog MCP server failed to start:", error);
  process.exit(1);
});
