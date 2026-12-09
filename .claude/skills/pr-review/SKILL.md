---
name: pr-review
description: Review a pull request with three parallel reviewers (bugs, performance, security) and merge their findings into one review. Use when the user types /pr-review [pr-number].
disable-model-invocation: true
argument-hint: "[pr-number]"
---

# /pr-review [pr-number]

Review the change in `$ARGUMENTS`: a pull request number, or nothing for the current branch.

## 1. Pick the diff command

- With a PR number `<n>`: `gh pr diff <n>`
- Without one: `git diff main...HEAD`

If the diff is empty, say so and stop.

## 2. Run the three reviewers in parallel

In a single message, launch these three agents with the Agent tool, one each:

- `bug-hunter`
- `performance-reviewer`
- `security-reviewer`

Give each the same prompt: the exact diff command from step 1, and that it must run that command itself. Do not paste the diff into the prompt. Each agent returns findings only, as `[severity] file:line: problem. Fix: fix.`

## 3. Write one review

Combine the three reports into a single review:

- **Group by severity:** Critical, High, Medium, Low, in that order. Skip empty groups.
- **Merge duplicates:** when two reviewers report the same problem at the same place, keep one entry, take the higher severity, and note which angles raised it.
- **Each entry:** `file:line`, the problem, and the one-line fix.
- **Do not add findings of your own** and do not soften or drop what the reviewers reported. If one reviewer's finding looks wrong after you check the code, say so on that entry instead of removing it.
- **End with a verdict:** **Approve** if there are no findings above Low, **Request changes** if there is any Critical or High finding, otherwise **Approve with comments**. Follow it with one sentence naming what drove it.

Only print the review. Do not post it to the pull request, edit files or commit.
