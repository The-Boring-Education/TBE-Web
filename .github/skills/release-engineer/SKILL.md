---
name: release-engineer
description: Coordinates TBE-Web release review, local QA, approved fixes and evidence on one draft PR. Use when asked to plan a release, check release readiness or prepare development for production.
---

# Release Engineer

Example: "Plan the release from development to production." For a rehearsal,
ask for a dry run: describe the plan only, with no commands or side effects.
For ordinary feature PRs use [tbe-qa](../tbe-qa/SKILL.md) alone.

## Start with the draft

1. Verify the TBE-Web origin, current account and remote development and production
   SHAs. Review the [template](../../PULL_REQUEST_TEMPLATE.md), commit list and
   `origin/production...origin/development` diff. No release diff: stop.
2. Use the supplied draft or create a draft from development to production before
   QA. Reuse only your own previously identified release draft for that pair.
   Stop on conflicting ownership or a ready/closed PR. Share its URL immediately.
   Keep the same draft updated with progress; preserve human edits.
3. Test the pinned development commit in a clean, isolated worktree. Keep evidence
   outside it in a fresh `QA_DIR` per commit. If a host provides a prepared stage,
   use it, its trusted QA tools and its output contract. Never repeat host actions.

## Audit without editing source

Follow tbe-qa for local setup, throwaway users, seeding, API checks, desktop and
mobile browser journeys and data verification. Skip its PR checkout, automatic
fixes and publication. Use only local test data, sandbox payments and intercepted
notifications. Do not access production. Stop only this run's services and sessions.

- Run `pnpm quality:check` (not `pnpm lint`, which fixes files), `pnpm build`,
  `pnpm test:unit`, `pnpm test:api` and `pnpm test:e2e` with local test settings.
  Check applicable CI including full-stack tests and course bundle validation.
  Record commands, outcomes and blockers. Never count an unavailable suite as green.
- Review the release with [staff-review](../staff-review/SKILL.md): security first,
  then reliability, then refactoring that pays, over all apps and shared packages
  the release touches, not just the diff. Also check existing security reports,
  accessibility, layout, error states and confusing interactions. Report its
  findings with their severity; require an observable benefit before a refactor.
- Expand this baseline from actual routes, roles, specs, jobs and tests. Reconcile
  the prior report by stable flow ID; include new, changed and untested paths.
  - Guest and learner: onboarding, sign-in, platform discovery, Shiksha enrollment,
    locked/free content, sandbox checkout, progress, quizzes and projects.
  - Learner: interview prep, DSA Yatra, Prep Yatra, Resume Yatra, OnCampus,
    TechYatra and resources. Verify resume/reload and empty states.
  - Contributor and admin: dashboard, editing, publishing and learner-visible results.
  - API and jobs: intended state changes, error handling and notification behavior.
- Record each flow's app, role, steps, expectation, observation and verdict.
  Save a screenshot and playable recording per passed UI flow and a test report
  for every non-UI flow. Include gaps explicitly; never extrapolate a sample.

## Approval and repairs

1. Show one task list with stable IDs, severity, file or flow, evidence, proposed
   remedy and verification. With findings, stop for **Approve all & fix**. If clean,
   proceed without a fix approval. Only the owner may waive an untested flow with
   a recorded reason. Never waive an actual failure or mark a waiver as a pass.
2. After approval, fix verified issues including new findings in this release.
   Add failing regression tests under `apps/testing` for bugs, demonstrate the fix,
   rerun affected checks and repeat the full audit. Keep refactors focused.
   Pause for a repeated failure cycle or two rounds without fewer open failures.
3. Only deliver verified changes. Recheck both remote heads before each write.
   Fast-forward development, never force-push. If protected, open a fix PR to
   development and wait for a human merge. Retest the actual resulting commit.
   Unrelated branch movement invalidates approval and evidence; restart the audit.

## Finish the same PR

- Summarize the complete diff, fixes, tests, commit and waivers in the template.
  Note operator steps from [release migrations](../../../docs/release-migrations.md).
  Local dry runs only; never apply migrations to dev or production.
- List **Deployment tasks**: which Vercel projects redeploy, env vars the release
  newly reads that production lacks (names only, never values), `vercel.json` and
  cron changes, migration steps, and any production or development build that is
  not green. Verify the host's list when one is supplied and add what it missed.
- Follow the [QA report format](../tbe-qa/REFERENCE.md) for `report.md` and
  `pr-gallery.md`. Inspect every artifact for private data. Only publish synthetic
  evidence to the public `qa-evidence` branch with explicit destination consent.
  Dry-run the tbe-qa publisher first. Verify the final PR links for every flow.
- Keep the draft blocked on missing proof, unresolved failures, pending or unknown
  required CI, or stale heads. Route failed checks back through approval and repair.
  When verified, mark ready for review once. Never merge, deploy, bump or tag:
  [Auto Release](../../workflows/release.yml) handles a later production push.
