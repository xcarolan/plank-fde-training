// The only module that reads process.env. Everything else imports from here.
const databaseUrl = process.env.DATABASE_URL || "memory://";
const posthogHost = process.env.POSTHOG_HOST || "https://us.i.posthog.com";

export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // A postgres:// URL uses that server. Anything else is a PGlite data
  // directory, and unset means an in-memory database that starts empty.
  databaseUrl,
  // The database MCP server's connection. Point it at a read-only role for
  // a hard guarantee; by default it shares the app's database.
  mcpDatabaseUrl: process.env.MCP_DATABASE_URL || databaseUrl,
  // PostHog project API key. Unset means analytics events are not sent.
  posthogKey: process.env.POSTHOG_KEY || "",
  posthogHost,
  // For the PostHog MCP server, which reads events back: the app host (not
  // the ingestion host), a personal API key with read scopes, and the
  // project id. Unset key or project means the server's tools explain that.
  // Defaults to the app host in the same region as POSTHOG_HOST, e.g.
  // https://eu.i.posthog.com → https://eu.posthog.com.
  posthogApiHost:
    process.env.POSTHOG_API_HOST ||
    posthogHost.replace(/\/\/([a-z]+)\.i\.posthog\.com/, "//$1.posthog.com"),
  posthogPersonalApiKey: process.env.POSTHOG_PERSONAL_API_KEY || "",
  posthogProjectId: process.env.POSTHOG_PROJECT_ID || "",
  // True under `next dev`, where content files can change while the server runs.
  dev: process.env.NODE_ENV === "development",
};
