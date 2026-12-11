# API routes

## Shape of a route

A route is a folder under `src/app/api/<name>/` with three files:

- `route.ts`: the handlers (`GET`, `POST`, ...).
- `types.ts`: the zod schemas for the request and the response, plus the types inferred from them.
- `route.test.ts`: tests that call the handlers directly.

The schemas in `types.ts` are the contract. A handler parses input with them and builds its output to satisfy them (`satisfies GetResponse`). Change the schema first, then the handler and the tests. Never let the response drift from the schema.

## Status codes

| Code | When                                                                  |
| ---- | --------------------------------------------------------------------- |
| 200  | Successful read                                                       |
| 201  | Resource created (`POST`)                                             |
| 400  | Invalid query, or a body that isn't JSON or fails the schema          |
| 415  | `Content-Type` is not `application/json`                              |
| 503  | A dependency is down (`/api/health` when the database is unreachable) |

Error bodies look like `{ error, issues: [{ path, message }] }`. Return only the path and message of each issue, never the submitted input.

## Handlers hold no logic

A handler only parses the input, calls a function in `src/lib`, and shapes the response. Business rules, queries and anything reusable belong in `src/lib`. Keep `process.env` out of routes too: import from `@/lib/config`.
