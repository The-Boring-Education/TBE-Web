# Lifecycle Emails: specs

PRD: [lifecycle-emails.md](../../prd/lifecycle-emails.md) · Contract additions: [00-contracts.md](./00-contracts.md) · Builds on: [Learner Emails specs](../learner-emails/README.md) and [contracts](../learner-emails/00-contracts.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md)

There's one spec per slice. Each slice is a tracer bullet: a thin piece of work that goes end to end through every layer it needs and can be shown or checked on its own. **AFK** slices (`ready-for-agent`) can be built and merged without a human decision. **HITL** slices (`ready-for-human`) need a person; in this plan that's only the rollout.

Lifecycle Emails add one kind to the Learner Emails foundation, so they reuse its contracts. [00-contracts.md](./00-contracts.md) lists only what's added or changed; everything else is as in the [Learner Emails contracts](../learner-emails/00-contracts.md). Slices are named L1–L3 so they're never confused with Learner Emails S1–S7. There are no GitHub issues for these slices: these files are the specs.

## How to work a slice

1. Wait until its blockers are merged.
2. Branch from `development` as `feat/lifecycle-emails/lN-short-name`.
3. Open a PR titled `Lifecycle Emails LN: <slice name>` and link the slice's spec.
4. Meet every acceptance criterion, including the tests listed in the spec. If a decision changes, update the PRD, the contracts or the spec in the same PR.
5. When the PR merges, set the slice's status below to `done`.

## Dependency graph

```mermaid
graph LR
  S3["Learner Emails S3: Email preferences"] --> L1
  S4["Learner Emails S4: Daily Nudge"] --> L1
  L1 --> L2
  S7["Learner Emails S7: Rollout"] --> L3
  L1 & L2 --> L3
```

| #   | Spec                                               | Type | Label           | Blocked by                | Status |
| --- | -------------------------------------------------- | ---- | --------------- | ------------------------- | ------ |
| L1  | [Onboarding Sequence](./01-onboarding-sequence.md) | AFK  | ready-for-agent | Learner Emails S3 and S4  | todo   |
| L2  | [Win-back Sequence](./02-win-back-sequence.md)     | AFK  | ready-for-agent | L1                        | todo   |
| L3  | [Rollout on Dev and Prod](./03-rollout.md)         | HITL | ready-for-human | L1, L2, Learner Emails S7 | todo   |

L1 adds everything the kind needs (Site Setting, Email Preference, signed-link scope, catalog entry, run job and workflow step) with the Onboarding track. L2 adds the Win-back track to the same job.
