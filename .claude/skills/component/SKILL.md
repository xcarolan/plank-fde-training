---
name: component
description: Scaffold a new WorkBot component and its test. Use when the user types /component <Name>.
disable-model-invocation: true
argument-hint: <Name>
---

# /component <Name>

Create `src/components/<kebab-name>.tsx` and `src/components/<kebab-name>.test.tsx` for the component named in `$ARGUMENTS`.

## Pattern to match

Read these two files first and mirror their structure, imports and style:

- `src/components/site-header.tsx`: the component
- `src/components/site-header.test.tsx`: the test

## Steps

1. **Name it.** `<Name>` is PascalCase (`UserCard`). The file name is its kebab-case form (`user-card`). If the name is missing, or a file with that name already exists in `src/components/`, stop and ask.
2. **Write the component** at `src/components/<kebab-name>.tsx`:
   - A named export (`export function <Name>() {…}`), not a default export.
   - A Server Component. Add `"use client"` only if it truly needs state, effects, event handlers or browser APIs, and then keep the component a small leaf.
   - Build it from the shadcn primitives in `src/components/ui/` (`Button`/`buttonVariants`, `Card`, etc.). Check what exists there before reaching for raw elements, and use Tailwind classes for layout.
   - Import with the `@/` alias, never deep relative paths. Do not read `process.env`; settings come from `@/lib/config`.
3. **Write the test** at `src/components/<kebab-name>.test.tsx`, beside the component:
   - Render with `renderToStaticMarkup` from `react-dom/server` and assert on the markup with Vitest's `describe`/`it`/`expect`, as `site-header.test.tsx` does.
   - Assert the visible text and any `href`s the component renders.
4. **No barrel file.** This project imports components by path (`@/components/<kebab-name>`). Do not create or edit an `index.ts` that re-exports components.
5. **Verify.** Run `npm run test`, then `npm run check`. Fix anything that fails and report real output. Do not commit unless asked.
