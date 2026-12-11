<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# WorkBot

WorkBot is a Next.js (App Router) web app, scaffolded from the course template and built up in small features through the pull request loop. It has a landing page, a settings page and a health endpoint (`/api/health`). Styling is Tailwind CSS with shadcn-style components in `src/components/ui`.

## Commands

- `npm run dev`: start the dev server
- `npm run build`: production build
- `npm run start`: serve the production build
- `npm run lint`: ESLint
- `npm run format:check`: Prettier check (fix with `npx prettier --write .`)
- `npm run typecheck`: `next typegen` then `tsc --noEmit`
- `npm test`: run the Vitest tests once (`vitest run`)
- `npm run check`: lint, format, typecheck, test and build. Run it before every PR; CI runs the same.

## Project tooling

- Skills (type to run): `/component <Name>`, `/api-route <name> [methods]`, `/pre-deploy`, `/pr-review [pr-number]`.
- Reviewer agents used by `/pr-review`: `bug-hunter`, `performance-reviewer`, `security-reviewer` (`.claude/agents/`).
- Hook: `.claude/settings.json` runs Prettier on every file Claude edits or writes (PostToolUse on `Edit|Write`).
- MCP server: `workbot-db` in `.mcp.json` (`npm run mcp:db` by hand) gives read-only access to the database over stdio. Tools `query`, `schema` and `describe-table`, and the resource `db://tables`. Every statement runs alone in a read-only transaction that is rolled back. It connects with `MCP_DATABASE_URL` if set (use a read-only role), otherwise `DATABASE_URL`. An in-memory database is private to each process, so point it at Postgres or a PGlite directory to see the app's data.
- MCP server: `workbot-posthog` in `.mcp.json` (`npm run mcp:posthog` by hand) reads analytics back from PostHog: `get-events`, `get-event-definitions` and `check-event-fired` (use it after triggering a funnel event to confirm it arrived). It needs `POSTHOG_PERSONAL_API_KEY` (a personal API key with read scopes only) and `POSTHOG_PROJECT_ID`, from the environment or `.env.local`; `POSTHOG_API_HOST` defaults to the app host in `POSTHOG_HOST`'s region (`https://eu.i.posthog.com` → `https://eu.posthog.com`) and must be `https://` (plain `http` only for localhost). `get-events` leaves out PostHog's own `$`-properties, which can hold IPs, URLs and user agents.

## Conventions

Every change must follow these.

**Where files go**

- Routes, layouts and route handlers: `src/app/` (App Router only)
- Shared components: `src/components/`; generic UI primitives: `src/components/ui/`
- Helpers and config: `src/lib/`
- Import with the `@/` alias (`@/lib/config`), not deep relative paths.

**Server Components by default**

- A Server Component renders on the server and sends no JavaScript to the browser. Write every component as one.
- Add `"use client"` only when a component needs state, effects, event handlers or browser APIs. Put it on the smallest leaf component, never a whole page or layout.

**One module reads `process.env`**

- `src/lib/config.ts` is the only file that touches `process.env`. Everything else imports from `@/lib/config`.
- Add new settings there, with a default where one makes sense. Never read `process.env` anywhere else.
- Never expose secrets to client components.

**Workflow**

- Small commits with honest messages; one feature per branch and PR.
- Keep `npm run check` green.
