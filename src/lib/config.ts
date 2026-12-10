// The only module that reads process.env. Everything else imports from here.
export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // True under `next dev`, where content files can change while the server runs.
  dev: process.env.NODE_ENV === "development",
};
