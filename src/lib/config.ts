// The only module that reads process.env. Everything else imports from here.
export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // A postgres:// URL. Without one the app uses an embedded database kept in
  // .data/pg; memory:// holds it in memory instead (used by tests).
  databaseUrl: process.env.DATABASE_URL || "",
  // PostHog project API key. Without one, analytics does nothing.
  posthogKey: process.env.POSTHOG_KEY || "",
  posthogHost: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
  // For the PostHog MCP server, which reads events back. Reading needs a
  // personal API key and the app host, not the capture key and host above.
  posthogPersonalKey: process.env.POSTHOG_PERSONAL_API_KEY || "",
  posthogProjectId: process.env.POSTHOG_PROJECT_ID || "",
  posthogApiHost: process.env.POSTHOG_API_HOST || "https://us.posthog.com",
  // Anthropic API key for the Anthropic provider. Server-side only.
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || "",
  // OpenAI API key for the OpenAI provider. Server-side only.
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  // True under `next dev`, where content files can change while the server runs.
  dev: process.env.NODE_ENV === "development",
};
