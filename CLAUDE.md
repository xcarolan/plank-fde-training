# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Notes beyond AGENTS.md

- Vitest is the test runner: `npm test` runs it once, and test files sit beside the code as `*.test.ts(x)`. `npm run check` (lint, Prettier, `next typegen` + `tsc --noEmit`, `npm test`, `next build`) is the whole verification gate, and `.github/workflows/ci.yaml` runs exactly that on Node 22 for every PR and push to `main`. To check a single piece, run its script on its own (e.g. `npm run lint`).
- Next.js 16 and React 19 here differ from older versions. Read the guide in `node_modules/next/dist/docs` before using an unfamiliar API.
- `src/lib/config.ts` currently exposes `environment` (`VERCEL_ENV`), `commit` (`VERCEL_GIT_COMMIT_SHA`, first 7 characters), `databaseUrl` (`DATABASE_URL`), `mcpDatabaseUrl` (`MCP_DATABASE_URL`, falling back to `DATABASE_URL`), `posthogKey` (`POSTHOG_KEY`; unset turns analytics off) and `posthogHost` (`POSTHOG_HOST`, default `https://us.i.posthog.com`), the PostHog MCP server's `posthogApiHost` (`POSTHOG_API_HOST`, defaulting to the app host in `POSTHOG_HOST`'s region), `posthogPersonalApiKey` (`POSTHOG_PERSONAL_API_KEY`) and `posthogProjectId` (`POSTHOG_PROJECT_ID`) and `dev` (`NODE_ENV` is `development`). `/api/health` and `/admin/settings` read from it, which is the pattern new settings should follow.
- Analytics: `src/proxy.ts` gives each browser a random `visitor` cookie; `track(event, properties)` in `src/lib/analytics.ts` posts to PostHog inside `after()`; `<PageView event=… />` records page views from the browser (it renders the client `Track` component, which beacons to `/api/track`, only when `POSTHOG_KEY` is set). Events and their allowed properties are typed in `EventProperties`; never add personal data (titles, details, names, emails, URLs, IPs).
- Requests are stored in Postgres through `query(text, params)` in `src/lib/db.ts`. A `postgres://` `DATABASE_URL` uses that server through postgres.js; anything else is an embedded PGlite data directory, and unset means an in-memory database that starts empty (what tests and a bare `npm run dev` use).
- `AGENTS.md` starts with a block that `next dev` regenerates. Edit only the WorkBot section below it, and don't remove the generated block.
- Day-by-day course progress is verified from commit history in this repo (see `README.md`), so keep commits small and messages accurate.
