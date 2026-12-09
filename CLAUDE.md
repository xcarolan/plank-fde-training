# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Notes beyond AGENTS.md

- There is no test runner. `npm run check` (lint, Prettier, `next typegen` + `tsc --noEmit`, `next build`) is the whole verification gate, and `.github/workflows/ci.yaml` runs exactly that on Node 22 for every PR and push to `main`. To check a single piece, run its script on its own (e.g. `npm run lint`).
- Next.js 16 and React 19 here differ from older versions. Read the guide in `node_modules/next/dist/docs` before using an unfamiliar API.
- `src/lib/config.ts` currently exposes `environment` (`VERCEL_ENV`) and `commit` (`VERCEL_GIT_COMMIT_SHA`, first 7 characters). Both `/api/health` and `/settings` read from it, which is the pattern new settings should follow.
- `AGENTS.md` starts with a block that `next dev` regenerates. Edit only the WorkBot section below it, and don't remove the generated block.
- Day-by-day course progress is verified from commit history in this repo (see `README.md`), so keep commits small and messages accurate.
