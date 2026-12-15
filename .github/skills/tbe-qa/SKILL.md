---
name: tbe-qa
description: Runs local, agent-driven QA on a TBE-Web pull request like a real user. It starts the local stack, seeds throwaway QA data, logs in without Google OAuth, clicks through the PR's flows in a real browser while recording video and screenshots, checks the database and API, fixes any bug it finds with a regression test (pushed to the PR), and posts the evidence to the PR. Use when asked to "QA", "test like a user", "manually test", "verify", "dogfood" or "give a go-ahead on" a TBE-Web PR, branch or feature, or to "record a demo" or "update the PR with screenshots/video".
---

# TBE QA (local, agent-driven)

Replaces the "intern pulls the branch and clicks around" step. One run produces:

1. a verdict
2. a findings table
3. recordings and screenshots on the PR
4. fix commits with regression tests

Scripts live in `.github/skills/tbe-qa/scripts/`. Run them **from the repo root of the branch under test**.

| Script                                                                       | Purpose                                                                                                                |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `stack.sh up [apps] / warm <urls> / status / down`                           | Start Mongo and the dev servers (`api platform` by default), compile pages before recording, stop only what it started |
| `qa-db.cjs user / login / bearer / insert / clone / update / find / cleanup` | QA users (`@tbe.local`), browser login via signed tokens, seed data tagged `qaSeed`, cleanup. Refuses non-local Mongo  |
| `publish-evidence.sh <pr> [--dry-run]`                                       | webm → mp4 + gif, push to the `qa-evidence` orphan branch, comment on the PR, refresh the gallery in the PR body       |

## Workflow

Copy this checklist into your todo list and work through it in order.

1. **Scope.**
   - `gh pr view <n>`: read the body's "How to test manually", the linked spec (`docs/specs/...`) and the diff.
   - Write a numbered test plan: every manual step, every acceptance criterion, plus risky paths the PR doesn't mention.
   - For access rules and paywalls, list **every** route that returns the guarded data and test each one.
2. **Check out.**
   - `gh pr checkout <n>`.
   - Never run `git stash`. Use `git worktree add` if you need another branch.
   - `export QA_DIR=~/Downloads/tbe-qa-pr-<n>`.
3. **Stack.**
   - `bash .github/skills/tbe-qa/scripts/stack.sh up api platform` (add `admin`, `dsayatra`, … as needed).
   - Then `stack.sh warm <each page you will record>`.
4. **Seed.**
   - One QA user per role, e.g. `qa-db.cjs user qa-learner@tbe.local`. Never use real accounts. Add `--admin` only for admin flows, because admins bypass paywalls.
   - Clone real content instead of editing it: `clone <collection> <id> '<overrides>'`, or build the doc from `find --raw` and `insert` it.
5. **Prove the API first.**
   - Use curl with `-H "Authorization: Bearer $(node …/qa-db.cjs bearer <email>)"`. Never echo the token.
   - Cover logged out, wrong user, spoofed `userId` in the query or body, admin-only writes, and status codes.
6. **Drive the browser** (`agent-browser`, see REFERENCE.md):
   - Log in with `qa-db.cjs login <session> <email>`.
   - Record each journey: `record start $QA_DIR/videos/NN-name.webm <url>`, act, `record stop`.
   - Screenshot every state you assert on, to `$QA_DIR/screenshots/NNx-name.png`.
   - **Look at the screenshots.** Read the visible copy, not just the DOM.
   - Repeat the key screens at a mobile size (390×844).
7. **Verify the data.** `qa-db.cjs find …` for every write the flow should cause, and the ones it shouldn't.
8. **Fix loop.** Repeat for each real finding:
   1. Write a failing test in `apps/testing` (unit or integration) and run it: red.
   2. Fix.
   3. Run it again: green.
   4. Prove it's red without the fix: `git diff -- <fix files> > p && git apply -R p && <run test>; git apply p`.
   5. Re-QA the flow in the browser and record "after" evidence.
   6. Check types and lint (see REFERENCE.md), then commit `fix(<area>): …` and push to the PR branch.

   Report pre-existing or out-of-scope issues as follow-ups. Don't fix them.

9. **Report.**
   - Write `$QA_DIR/report.md` with relative links, plus an optional `$QA_DIR/pr-gallery.md`. Template: REFERENCE.md.
   - Run `publish-evidence.sh <n> --dry-run`, check the output, then run it without `--dry-run`.
10. **Clean up.**
    - `qa-db.cjs cleanup`, `stack.sh down`, `agent-browser close --all`.
    - Confirm `git status` and `git stash list` look the same as before the run.
11. **Watch CI.**
    - `gh pr checks <n>` after every push. A red check is a finding: open the failing job's log and fix it if the PR caused it.
    - Report it otherwise (for example, existing CodeQL alerts).
    - Post a short follow-up comment with what changed.

## Rules

- **Local only.** Load `.env.local` + `.env.development`, never `.env.production`. Payments use Cashfree **sandbox** only.
- **Public repo.** Evidence is world-readable. Only throwaway `@tbe.local` users and seeded data may appear: no real names, emails, tokens or secrets.
- **Don't touch the user's data.**
  - Seed with `qaSeed` and clone rather than edit.
  - `update` only touches `qaSeed` docs unless you pass `--any`.
  - `cleanup` removes QA users and everything they own.
- **Don't trust it until you've seen it.** A finding needs a screenshot or response body. A pass needs both the UI and the data.
- **Don't blame the app for your own setup.** Before reporting a finding, rule out your seed data (for example, `find` trimming content) and tooling quirks (for example, `record start` opening a new tab).

See [REFERENCE.md](REFERENCE.md) for auth details, agent-browser recipes, payments, the report template and gotchas.
