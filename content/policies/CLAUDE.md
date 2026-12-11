# Company policies

## One policy per file

Each policy is one Markdown file in this folder, for example `annual-leave.md`. The file name is the slug and the URL: `annual-leave.md` is served at `/policies/annual-leave`. Use a kebab-case slug (lowercase letters and digits, separated by single hyphens). Never put two policies in one file or split one across several.

## Front matter

Every file starts with a YAML front matter block holding exactly these four fields. All are required and must not be empty. The schema is strict, so a misspelt or extra key fails the build instead of being dropped.

| Field     | What it holds                                                                |
| --------- | ---------------------------------------------------------------------------- |
| `title`   | The policy's name, shown as the page heading and in the list                 |
| `summary` | One sentence saying what the policy covers, shown in the list                |
| `owner`   | The team that owns the policy and answers questions about it                 |
| `updated` | The date the policy last changed, as `YYYY-MM-DD` (for example `2026-10-14`) |

Update `updated` whenever the content changes.

## Writing a policy

- Start the body with a `##` heading. The page already renders `title` as the `h1`, so don't repeat it.
- Keep it short and practical: a few `##` sections, each with a sentence or two or a short list. Say what to do, not the history.
- Write to the reader ("Check whether the meeting could happen by video first"), in plain language.
- Name the team to contact in bold, such as **Operations**, and say how to reach them (usually by raising a request).
- Link to another policy with its path, such as `[expenses policy](/policies/expenses)`, never a full URL.
- The body must not be empty.

## Checking your change

`src/lib/policies.ts` reads and validates every file in this folder. A bad file name, front matter field, date or empty body fails `npm run build` and names the file, so run `npm run check` before opening a PR.
