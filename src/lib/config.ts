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
};
