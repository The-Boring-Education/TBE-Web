# Learner Emails: specs

PRD: [learner-emails.md](../../prd/learner-emails.md) · Contracts: [00-contracts.md](./00-contracts.md) · Decision: [ADR 0004](../../adr/0004-learner-emails-delivery-ledger.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) · Tracked on PR #1429

There's one spec per slice. Each slice is a tracer bullet: a thin piece of work that goes end to end through every layer it needs and can be shown or checked on its own. **AFK** slices (`ready-for-agent`) can be built and merged without a human decision. **HITL** slices (`ready-for-human`) need a person; in this plan that's only the rollout.

Names and shapes shared by more than one slice (kinds, ledger rows, the Sender, signed links, endpoints) live in [00-contracts.md](./00-contracts.md) so they're defined once. There are no GitHub issues for these slices: these files are the specs, and the checklist on PR #1429 tracks progress.

## How to work a slice

1. Wait until its blockers are merged.
2. Branch from `feat/learner-emails` as `feat/learner-emails-sN-short-name`. Git can't create `feat/learner-emails/…` while the `feat/learner-emails` branch exists. Once #1427 and #1429 have merged, branch from `development` instead.
3. Open a PR titled `Learner Emails SN: <slice name>` and link the slice's spec.
4. Meet every acceptance criterion, including the tests listed in the spec. If a decision changes, update the PRD, the contracts or the spec in the same PR.
5. When the PR merges, set the slice's status below to `done` and tick it on PR #1429.

## Dependency graph

```mermaid
graph LR
  P1427["PR 1427: Site Settings"] --> S1
  S1 --> S2
  S1 --> S3
  S1 --> S4
  S4 --> S5
  S1 & S4 --> S6
  S2 & S3 & S5 & S6 --> S7
```

| #   | Spec                                                                                  | Type | Label           | Blocked by | Status |
| --- | ------------------------------------------------------------------------------------- | ---- | --------------- | ---------- | ------ |
| S1  | [Completion Email tracer bullet: finishing a course](./01-completion-email-course.md) | AFK  | ready-for-agent | none       | todo   |
| S2  | [Completion Email for interview sheets](./02-completion-email-sheets.md)              | AFK  | ready-for-agent | S1         | todo   |
| S3  | [Email preferences on the profile](./03-email-preferences.md)                         | AFK  | ready-for-agent | S1         | todo   |
| S4  | [Daily Nudge](./04-daily-nudge.md)                                                    | AFK  | ready-for-agent | S1         | todo   |
| S5  | [Community Invite and Community Joined](./05-community-invite.md)                     | AFK  | ready-for-agent | S4         | todo   |
| S6  | [Retry rejected Completion Emails](./06-retry-rejected-completion-emails.md)          | AFK  | ready-for-agent | S1, S4     | todo   |
| S7  | [Rollout on Dev and Prod](./07-rollout.md)                                            | HITL | ready-for-human | S1–S6      | todo   |

S1 builds on #1427's Site Settings, which are already on `feat/learner-emails`, so it can start now. S2, S3 and S4 can be built in parallel once S1 has merged.

## Testing across slices

As decided in the PRD:

- **Integration tests** (in-memory MongoDB, using the shared helper the Period Close tests use) cover the Learner Email Sender, the Delivery Ledger, audiences and Next Step, and the Scheduled Run.
- **Unit tests** cover signed links and templates.
- **No E2E.** UI and pages are checked by hand in S7.
- Only the email client is faked, so preferences, switches and the ledger are always exercised for real.
