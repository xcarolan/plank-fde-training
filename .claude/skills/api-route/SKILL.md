---
name: api-route
description: Scaffold a validated WorkBot API route with Zod schemas and tests. Use when the user types /api-route <name> [methods].
disable-model-invocation: true
argument-hint: <name> [methods]
---

# /api-route <name> [methods]

Create three files in `src/app/api/<name>/` for the arguments in `$ARGUMENTS`.

## Arguments

- `<name>`: the route segment, kebab-case (`work-items`). If missing, or `src/app/api/<name>/` already exists, stop and ask.
- `[methods]`: optional, comma- or space-separated HTTP methods (`GET,POST`). Upper-case them. Default: `GET`. Allowed: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`. Reject anything else.

## Pattern to match

Read `src/app/api/health/route.ts` first. Handlers are plain exported functions returning `Response.json(...)`. Before writing a handler, skim the route handler guide in `node_modules/next/dist/docs/` since this Next.js version differs from older ones (for example, how `request` and dynamic params are typed).

## Setup

Zod validates data and infers the TypeScript type from the schema. If `zod` is not a direct dependency in `package.json`, run `npm install zod` (it may exist in `node_modules` only as a transitive dependency, which is not enough).

## Files

### `types.ts`

For each method, export a request schema and a response schema, plus the inferred types:

```ts
import { z } from "zod";

export const postRequestSchema = z.object({ title: z.string().min(1) });
export const postResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
});

export type PostRequest = z.infer<typeof postRequestSchema>;
export type PostResponse = z.infer<typeof postResponseSchema>;
```

- Name them `<method>RequestSchema` / `<method>ResponseSchema` (lower-case method), e.g. `getRequestSchema`.
- Methods with a body (`POST`, `PUT`, `PATCH`) validate the JSON body. `GET` and `DELETE` validate the query string (`Object.fromEntries(url.searchParams)`). Use realistic fields for `<name>`, not placeholders that always pass.

### `route.ts`

Export one function per method, named for the method (`export async function POST(request: Request)`).

- Parse input with `schema.safeParse(...)`. For body methods, read `await request.json()` inside a `try`; a malformed body is also a 400.
- On failure return `Response.json({ error: "Invalid request", issues }, { status: 400 })`, where `issues` is trimmed to what the caller needs: `result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))`. Never return the raw Zod issues, which can echo the submitted input.
- Routes are public unless told otherwise. WorkBot has no authentication yet, so if the user says the route needs auth, stop and ask how it should be checked instead of inventing a scheme. Mention in your report that the new route is unauthenticated.
- On success return `Response.json(...)` with a body that satisfies the matching response schema (use `satisfies <Method>Response`).
- Import schemas from `@/app/api/<name>/types`. Use the `@/` alias, never deep relative paths.
- Do not read `process.env`. Settings come from `@/lib/config`.

### `route.test.ts`

Vitest, calling the handlers directly with `new Request("http://localhost/api/<name>", {...})`. No server needed.

- **One test per method:** a valid request returns the expected status and a body that parses with the response schema (`schema.parse(await response.json())`).
- **One test with invalid input:** send bad input to a body- or query-validating handler and assert status `400` and that `issues` is a non-empty array. One such test in total, not one per method.
- Import with `@/app/api/<name>/route` and `@/app/api/<name>/types`.

## Verify

Run `npm run test`, then `npm run check`. Fix failures and report real output. Do not commit unless asked.
