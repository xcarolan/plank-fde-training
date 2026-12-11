# PostHog MCP server:

Acceptance Criteria

- [ ] `get-events`, `get-event-definitions` and `check-event-fired` tools, tested against a fake `fetch`, with its own `.mcp.json` entry

---

# Track the intake funnel:

Acceptance Criteria

- [ ] a proxy that sets a `visitor` cookie, a `track` helper that posts to PostHog inside `after()`, and a `Track` page-view component; the four events must reach PostHog without any personal data

---

# Database MCP server:

Acceptance Criteria

- [ ] `query`, `schema` and `describe-table` tools and a `tables` resource at `db://tables`; a read-only stdio entry point, registered in `.mcp.json`

---

# Move requests into Postgres:

Acceptance Criteria

- [ ] a `query(text, params)` helper that uses postgres.js for `postgres://` URLs and embedded PGlite otherwise; the four request functions rewritten as SQL; an `/api/health` route that returns 503 when the database is down, plus `error.tsx` and `not-found.tsx`

---

# Company policies

Acceptance Criteria

- [ ] 8 policies (expenses, travel and so on) as Markdown files with front matter, read and validated in one module, listed at `/policies` and each rendered at `/policies/<slug>`

---

# Filters

Acceptance Criteria

- [ ] filters on `/requests?team=&status=` appear as rows of links, so each filtered list has its own address; the query is parsed with a schema that ignores unknown values

---

# Status changes:

Acceptance Criteria

- [ ] the detail page gets one button per status the request can move to, each wired to a Server Action that updates the request and calls `refresh()`

---

# Request detail page:

Acceptance Criteria

- [ ] `/requests/<id>` shows the full request with team, priority and status badges; an unknown id gives a 404; each title on the list links to its detail page

---

# Settings move:

Acceptance Criteria

- [ ] the Settings page moves to `/admin/settings`

---

# Admin overview

Acceptance Criteria

- [ ] one card per status showing its count, plus the 5 most recent requests

![image.png](https://uploads.linear.app/a0e0c304-a645-4c46-99ae-710881d08690/5f68f983-75ec-4df6-a6f7-779a1a39c716/4029fdcf-8b6c-4301-8d80-f74fa9e278a6)

- [ ] The admin console shows the counts per status and the latest requests, and now holds the settings page.

---

# Admin shell:

Acceptance Criteria

- [ ] an `/admin` layout with side navigation
- [ ] ![image.png](https://uploads.linear.app/a0e0c304-a645-4c46-99ae-710881d08690/6a5e3b9a-8931-4471-851b-649d033130c7/0cc8677b-2344-4310-a944-54d97f09e66b)

---

# Requests API:

- [ ] `GET` and `POST /api/requests`, validated by the same schema; tests run every response through a response schema

---

# Requests list:

Acceptance Criteria

- [ ] `/requests` shown as a Table with priority and status badges, an empty state, a button to the form, and a header link

![image.png](https://uploads.linear.app/a0e0c304-a645-4c46-99ae-710881d08690/48341c59-a36f-429d-b718-f8da8870b550/895d2575-5d1e-47d8-a650-d543ed4ee036)

- [ ] The requests list, newest first, with priority and status as badges.

---

# Intake form:

Acceptance Criteria

- [ ] `/requests/new` built from Input, Textarea and NativeSelect; a Server Action either returns field errors or redirects to the list

![image.png](https://uploads.linear.app/a0e0c304-a645-4c46-99ae-710881d08690/b99add26-6792-4fe9-ab49-89cf4c653c3e/099ef9ee-3618-40a9-8354-4fcee3d5edff)

- [ ] The intake form. The schema's lists fill the selects, and each error from the Server Action shows under its field.

---

# Request data model:

Acceptance Criteria

a Zod schema with title, details, team and priority, plus its exported inferred type; an in-memory list shared via `globalThis`; `createRequest` and `listRequests` with unit tests for trimming, defaults and rejection

---

# create a page footer

---

# create page metadata

---

# Create a landing page

1. Create a branch with git switch -c <feature>.
2. Build the feature with Claude Code.
3. Run pnpm check.
4. Open a pull request with gh pr create --fill.
5. Review it with /codex:review from the Codex plugin.
6. Check the preview deployment.
7. Merge with gh pr merge --merge.

Replace the landing page. Give it a header with the product name and a link to settings, one paragraph on what WorkBot is for, and buttons to the settings page and the health check. Remove the starter files from public/.

---

# create a robots.txt

---

# create a favicon

---

# Create a settings page that shows the deployment

1. Create a branch with git switch -c <feature>.
2. Build the feature with Claude Code.
3. Run pnpm check.
4. Open a pull request with gh pr create --fill.
5. Review it with /codex:review from the Codex plugin.
6. Check the preview deployment.
7. Merge with gh pr merge --merge.

Add `/settings`, which shows the environment and the commit from `config.ts` in a Card, with a Badge for the environment.

---

# Create a health check endpoint

1. Create a branch with `git switch -c <feature>`.
2. Build the feature with Claude Code.
3. Run `pnpm check`.
4. Open a pull request with `gh pr create --fill`.
5. Review it with `/codex:review` from the Codex plugin.
6. Check the preview deployment.
7. Merge with `gh pr merge --merge`.

Write src/lib/config.ts, which reads VERCEL_ENV and the first 7 characters of VERCEL_GIT_COMMIT_SHA, with fallbacks for your machine. Add /api/health, which returns { status: "ok", commit }, and take it through the steps above.

---

# create a a 404 page
