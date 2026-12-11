// The only module that reads process.env. Everything else imports from here.
export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // A postgres:// URL uses that server. Anything else is a PGlite data
  // directory, and unset means an in-memory database that starts empty.
  databaseUrl: process.env.DATABASE_URL || "memory://",
  // True under `next dev`, where content files can change while the server runs.
  dev: process.env.NODE_ENV === "development",
};
