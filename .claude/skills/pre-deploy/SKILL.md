---
name: pre-deploy
description: Pre-deploy gate for WorkBot. Runs typecheck, tests, a console.log scan and an env-var check, then gives a pass/fail table and a verdict. Use when the user types /pre-deploy.
disable-model-invocation: true
---

# Pre-deploy check

The commands below run this checkout's own `npm test` and `npm run typecheck`, so only use this skill on a branch you trust.

Claude Code ran these four commands before you saw this file. Their output is below.

## 1. Typecheck (`npm run typecheck`, which runs `tsc --noEmit`)

!`out=$(npm run typecheck 2>&1); code=$?; echo "$out" | tail -n 30; [ $code -eq 0 ] || echo "EXIT CODE: $code"`

## 2. Tests (`npm test`)

!`out=$(npm test 2>&1); code=$?; echo "$out" | tail -n 30; [ $code -eq 0 ] || echo "EXIT CODE: $code"`

## 3. `console.log` under `src/`

!`grep -rn "console.log" src || echo "none found"`

## 4. Env vars in `.env.example` missing from `process.env` (after loading `.env.local`)

!`node -e "try{process.loadEnvFile('.env.local')}catch{};let t;try{t=require('fs').readFileSync('.env.example','utf8')}catch{console.log('NO .env.example FILE');process.exit(0)};const n=t.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#')).map(l=>l.replace(/^export\s+/,'').split('=')[0].trim());const m=n.filter(k=>!(k in process.env));console.log(m.length?'MISSING: '+m.join(', '):'OK: all '+n.length+' variables set')"`

## Your answer

Reply with exactly two things and nothing else:

1. A table with one row per check and a Result column of PASS or FAIL:

   | Check            | Result |
   | ---------------- | ------ |
   | Typecheck        |        |
   | Tests            |        |
   | No `console.log` |        |
   | Env vars         |        |

2. A one-line verdict: **READY TO DEPLOY** only if every row is PASS, otherwise **NOT READY** naming the failing checks.

Judge from the output above. Do not run the commands again, and add no explanations, suggestions or fixes.

- Typecheck and Tests: FAIL if the output shows errors, failures or an `EXIT CODE`.
- No `console.log`: FAIL if any match is listed, PASS on "none found".
- Env vars: FAIL on `MISSING:` or `NO .env.example FILE`, PASS on `OK:`.
