---
name: tbe-qa
description: Runs local, agent-driven QA on a TBE-Web pull request like a real user. It starts the local stack, seeds throwaway QA data, logs in without Google OAuth, clicks through the PR's flows in a real browser while recording video and screenshots, checks the database and API, captures before/after comparisons for every UI change, fixes any bug it finds with a regression test (pushed to the PR), and posts the evidence to the PR. Use when asked to "QA", "test like a user", "manually test", "verify", "dogfood" or "give a go-ahead on" a TBE-Web PR, branch or feature, or to "record a demo" or "update the PR with screenshots/video".
---

# TBE QA (local, agent-driven)

Replaces the "intern pulls the branch and clicks around" step. One run produces:

1. a verdict
2. a findings table
3. recordings, screenshots and, for any UI change, before/after comparisons on the PR
4. fix commits with regression tests

Scripts live in `.github/skills/tbe-qa/scripts/`. Run them **from the repo root of the branch under test**.

| Script                                                                       | Purpose                                                                                                                |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `stack.sh up [apps] / warm <urls> / status / down`                           | Start Mongo and the dev servers (`api platform` by default), compile pages before recording, stop only what it started |
| `qa-db.cjs user / login / bearer / insert / clone / update / find / cleanup` | QA users (`@tbe.local`), browser login via signed tokens, seed data tagged `qaSeed`, cleanup. Refuses non-local Mongo  |
| `before-after.sh base [ref] / head / pair <before> <after> <out> [scale]`    | Swap the PR's UI changes out and back in on the running servers, and build labelled side-by-side images                |
| `publish-evidence.sh <pr> [--dry-run]`                                       | webm → mp4 + gif, push to the `qa-evidence` orphan branch, comment on the PR, refresh the gallery in the PR body       |

## Workflow

Copy this checklist into your todo list and work through it in order.

1. **Scope.**
   - `gh pr view <n>`: read the body's "How to test manually", the linked spec (`docs/specs/...`) and the diff.
   - Write a numbered test plan: every manual step, every acceptance criterion, plus risky paths the PR doesn't mention.
   - For access rules and paywalls, list **every** route that returns the guarded data and test each one.
   - If the diff touches anything outside `apps/api`, `apps/testing`, `docs` and `.github`, it's a **UI change**. List each screen it changes, with the user and state that shows it. These are your before/after targets.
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
7. **Before / after.** This is the default for every UI change. Skip it only when the diff has no UI files, and say so in the report.
   - Use the same session, seed data, state and viewport for both shots. Capture each target screen at **390×844** and **1440×900**.
   - Run `before-after.sh base`. It reverse-applies the PR's UI diff against `origin/development`, and the dev servers hot-reload. Run `stack.sh warm` on each page, then screenshot `screenshots/before-<screen>-<width>.png`.
   - Run `before-after.sh head` **straight away**, even if a capture failed. It restores the PR and checks the tree matches `HEAD`. Then warm the pages again and screenshot `screenshots/after-<screen>-<width>.png`.
   - Run `before-after.sh pair <before> <after> screenshots/compare-<screen>-<width>.png`, adding `50%` for 1440px shots.
   - **Look at every pair.** Note what the change moved, with a number where you can. For example: "primary action 1,405px → 479px from the top at 390px". Regressions the comparison reveals, such as overlap, wrapping, clipped icons or lost content, are findings.
   - A new screen has no before. Pair it with the screen it replaces or the closest sibling, or show the after alone and say why.
8. **Verify the data.** `qa-db.cjs find …` for every write the flow should cause, and the ones it shouldn't.
9. **Fix loop.** Repeat for each real finding:
   1. Write a failing test in `apps/testing` (unit or integration) and run it: red.
   2. Fix.
   3. Run it again: green.
   4. Prove it's red without the fix: `git diff -- <fix files> > p && git apply -R p && <run test>; git apply p`.
   5. Re-QA the flow in the browser, record "after" evidence, and re-capture the affected after shots and pairs.
   6. Check types and lint (see REFERENCE.md), then commit `fix(<area>): …` and push to the PR branch.

   Report pre-existing or out-of-scope issues as follow-ups. Don't fix them.

10. **Report.**
    - Write `$QA_DIR/report.md` with relative links. Template: REFERENCE.md.
    - For a UI change, also write `$QA_DIR/pr-gallery.md` with the before/after table and the measured differences. `publish-evidence.sh` puts it in the PR body's "Screenshots / Recordings" section.
    - Run `publish-evidence.sh <n> --dry-run`, check the output, then run it without `--dry-run`.
11. **Clean up.**
    - `qa-db.cjs cleanup`, `stack.sh down`, `agent-browser close --all`.
    - Confirm `git status` and `git stash list` look the same as before the run, and that `$QA_DIR/.stack/ui.patch` is gone.

## Rules

- **Local only.** Load `.env.local` + `.env.development`, never `.env.production`. Payments use Cashfree **sandbox** only.
- **Public repo.** Evidence is world-readable. Only throwaway `@tbe.local` users and seeded data may appear: no real names, emails, tokens or secrets.
- **Don't touch the user's data.**
  - Seed with `qaSeed` and clone rather than edit.
  - `update` only touches `qaSeed` docs unless you pass `--any`.
  - `cleanup` removes QA users and everything they own.
- **UI changes show before and after.** A UI PR isn't ready until its PR body shows each changed screen before and after, at both sizes.
- **Don't trust it until you've seen it.** A finding needs a screenshot or response body. A pass needs both the UI and the data.
- **Don't blame the app for your own setup.** Before reporting a finding, rule out your seed data (for example, `find` trimming content) and tooling quirks (for example, `record start` opening a new tab).

See [REFERENCE.md](REFERENCE.md) for auth details, agent-browser recipes, payments, the report template and gotchas.
