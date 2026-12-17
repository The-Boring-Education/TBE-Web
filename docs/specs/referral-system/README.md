# Referral System: specs

PRD: [referral-system.md](../../prd/referral-system.md) · Contracts: [00-contracts.md](./00-contracts.md) · Decision: [ADR 0009](../../adr/0009-referral-ledger-and-attribution.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md)

There's one spec per slice. Each slice is a tracer bullet: a thin piece of work that goes end to end through every layer it needs and can be shown or checked on its own. **AFK** slices (`ready-for-agent`) can be built and merged without a human decision. **HITL** slices (`ready-for-human`) need a person; in this plan that's the Dev/Prod rollout verification.

Names and shapes shared across slices (Referral Code format, `Referral` model, attribution storage, API contracts, `SiteSetting` key, analytics events) live in [00-contracts.md](./00-contracts.md) so they're defined once. If a slice needs to change a contract, it updates `00-contracts.md` in the same PR.

## How to work a slice

1. Wait until its blockers are merged into `development`.
2. Branch from `development` as `feat/referral-system/sN-short-name`.
3. Open a PR titled `feat(referrals): SN <slice name>` and link the slice's spec.
4. Meet every acceptance criterion, including the unit and integration tests listed in the spec, without breaking existing suites. If a decision changes, update the PRD, contracts, or spec in the same PR.
5. Set the slice's status below to `done` once merged.

## Dependency graph

```mermaid
graph LR
  S1["S1: Referral Code & Identity"] --> S2["S2: Attribution & Onboarding Lock"]
  S2 --> S3["S3: Learning Action Milestone & Points"]
  S1 & S2 & S3 --> S4["S4: Platform /referrals & Entry Points"]
  S1 & S2 & S3 --> S5["S5: Admin SiteSetting & Overview"]
  S4 & S5 --> S6["S6: Dev & Prod Rollout"]
```

| #   | Spec                                                                                                       | Type | Label           | Blocked by | Status |
| --- | ---------------------------------------------------------------------------------------------------------- | ---- | --------------- | ---------- | ------ |
| S1  | [Referral code generation and learner identity](./01-referral-code-and-identity.md)                        | AFK  | ready-for-agent | none       | todo   |
| S2  | [Attribution capture, cross-origin handoff, and onboarding lock](./02-attribution-and-onboarding-lock.md)  | AFK  | ready-for-agent | S1         | todo   |
| S3  | [First Learning Action promotion and Lifetime Points reward](./03-learning-action-milestone-and-points.md) | AFK  | ready-for-agent | S2         | todo   |
| S4  | [Platform /referrals page and /learn entry points](./04-platform-referrals-page-and-entry-points.md)       | AFK  | ready-for-agent | S1, S2, S3 | todo   |
| S5  | [Admin SiteSetting toggle and read-only Referral Overview](./05-admin-site-setting-and-overview.md)        | AFK  | ready-for-agent | S1, S2, S3 | todo   |
| S6  | [Rollout and end-to-end QA on Dev and Prod](./06-rollout.md)                                               | HITL | ready-for-human | S4, S5     | todo   |

S4 (learner UI) and S5 (admin switch + overview) can be built in parallel once S1–S3 are merged. Note: adding the `referralSystem` SiteSetting default (`false`) can land in S1 or alongside S5 as specified in [00-contracts.md](./00-contracts.md#2-site-setting) so all backend guards in S1–S3 read the setting from day one.

## Testing across slices

- **Integration tests** (in-memory MongoDB, reusing `apps/testing/src/integration/leaderboard/mongo.ts`) cover referral code uniqueness/generation, onboarding lock & self-referral blocking, `JOINED → SUCCESSFUL` atomic promotion in `pointLedger.ts`, `REFER` Lifetime Points without changing `PeriodScore`, and Admin Overview aggregation + auth.
- **Unit tests** cover code generator, normalization, attribution storage TTL serialization, referee name masking, Zod validators, and `/referrals` UI component states.
- **Manual E2E QA (`S6`)** verifies the full cross-origin `?ref=` → Google OAuth → `apps/onboarding` → `/learn` flow on Dev before switching `referralSystem` on in Production.
