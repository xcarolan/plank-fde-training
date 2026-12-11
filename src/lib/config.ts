// The only module that reads process.env. Everything else imports from here.
const databaseUrl = process.env.DATABASE_URL || "memory://";

export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // A postgres:// URL uses that server. Anything else is a PGlite data
  // directory, and unset means an in-memory database that starts empty.
  databaseUrl,
  // The database MCP server's connection. On Postgres it must be a login that
  // can only read; the server refuses to start with one that can write.
  mcpDatabaseUrl: process.env.MCP_DATABASE_URL || databaseUrl,
  // PostHog project API key. Unset means analytics events are not sent.
  posthogKey: process.env.POSTHOG_KEY || "",
  posthogHost: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
  // True under `next dev`, where content files can change while the server runs.
  dev: process.env.NODE_ENV === "development",
};
