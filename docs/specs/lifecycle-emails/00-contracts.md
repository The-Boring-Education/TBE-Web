# Lifecycle Emails: contract additions

Index: [README](./README.md) · PRD: [lifecycle-emails.md](../../prd/lifecycle-emails.md) · Base contracts: [Learner Emails 00-contracts.md](../learner-emails/00-contracts.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md)

This file only lists what Lifecycle Emails add to the [Learner Emails contracts](../learner-emails/00-contracts.md). Section numbers match that file. Everything not listed here applies unchanged. Each addition says which slice introduces it, and the slice that introduces it also updates the base contracts in the same PR.

## 1. Names (L1)

```ts
type LearnerEmailKind =
  "COMPLETION_EMAIL" | "DAILY_NUDGE" | "COMMUNITY_INVITE" | "LIFECYCLE_EMAIL";
type EmailPreferenceKey =
  | "completionEmails"
  | "dailyNudges"
  | "communityInvites"
  | "lifecycleEmails"
  | "leaderboardEmails";
type LearnerEmailSiteSetting =
  "completionEmails" | "dailyNudges" | "communityInvites" | "lifecycleEmails";

type LifecycleTrack = "ONBOARDING" | "WIN_BACK";
type LifecycleStep = 1 | 7 | 14 | 30;
const LIFECYCLE_STEPS: LifecycleStep[] = [1, 7, 14, 30];
```

| Kind              | Cadence   | Email Preference  | Site Setting (default **off**) | Introduced |
| ----------------- | --------- | ----------------- | ------------------------------ | ---------- |
| `LIFECYCLE_EMAIL` | SCHEDULED | `lifecycleEmails` | `lifecycleEmails`              | L1         |

| Key               | Label            | Description                                                                                                              |
| ----------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `lifecycleEmails` | Lifecycle Emails | Sends the 19:00 IST Day 1, 7, 14 and 30 emails to learners who signed up but never started, and to learners who stopped. |

## 2. Learner record fields (L1)

```ts
interface LearnerEmailFields {
  emailPreferences?: {
    // …the three Learner Emails keys…
    lifecycleEmails?: boolean; // a missing value means "on"
  };
}
```

Users gain a `{ createdAt: 1 }` index for the Onboarding audience.

## 3. Delivery Ledger (L1)

| Kind              | Delivery key                                               | `scheduledDay` | `expiresAt` |
| ----------------- | ---------------------------------------------------------- | -------------- | ----------- |
| `LIFECYCLE_EMAIL` | `LIFECYCLE_EMAIL:<userId>:<track>:<step>:<anchor IST day>` | IST day        | +180 days   |

- The anchor is the signup IST day (`ONBOARDING`) or the last IST day the learner learned (`WIN_BACK`), both as `DAILY` keys ([§10](../learner-emails/00-contracts.md#10-urls-and-time-keys)).
- Failures follow the Scheduled row of the base failure table: a rejection releases the claim, a timeout is never retried.

## 7. Signed links (L1)

- New scope `lifecycleEmails`, used for the "Unsubscribe from start and come-back emails" link.
- The `all` scope also sets `emailPreferences.lifecycleEmails` to `false`.

## 8. Email Catalog (L1, L2)

```ts
interface LearnerEmailContext {
  // …the three Learner Emails kinds…
  LIFECYCLE_EMAIL: {
    track: LifecycleTrack;
    step: LifecycleStep;
    anchorDay: string; // IST day the steps count from
    dayKey: string; // today's IST day
    suggestion?: LifecycleSuggestion; // ONBOARDING only: an enrolled but unstarted item
    nextStep?: NextStep; // WIN_BACK only, when the learner has one
  };
}

interface LifecycleSuggestion {
  itemType: "COURSE" | "INTERVIEW_SHEET";
  itemId: string;
  itemName: string;
  url: string; // its first chapter or question (§10)
}
```

- `deliveryKey` is as in §3, and `retentionDays` is 180.

## 9. Templates (L1, L2)

| Email                        | Subject                                              | Footer reason                | Main button                                         |
| ---------------------------- | ---------------------------------------------------- | ---------------------------- | --------------------------------------------------- |
| Onboarding, Day 1            | `{firstName}, pick your first thing to learn on TBE` | you signed up to TBE         | "Start {item}" → suggestion, else "Explore courses" |
| Onboarding, Day 7            | `Still deciding? Here's where TBE learners start`    | you signed up to TBE         | as Day 1                                            |
| Onboarding, Day 14           | `{firstName}, 20 minutes is all it takes to start`   | you signed up to TBE         | as Day 1                                            |
| Onboarding, Day 30           | `Your TBE account is ready when you are`             | you signed up to TBE         | as Day 1                                            |
| Win-back with a Next Step    | `{firstName}, {item} is waiting for you`             | you've learned on TBE before | "Continue: {stepTitle}" → Next Step                 |
| Win-back without a Next Step | `{firstName}, ready for what's next?`                | you've learned on TBE before | "Explore courses"                                   |

- Whenever the main button is "Explore courses", the email also links to explore interview sheets.
- Win-back bodies say "It's been {N} days since you last learned on TBE".
- The footer's kind label is "start and come-back emails". The final copy is reviewed in L3.

## 11. Endpoints

### Admin preview (L1; L2 adds `WIN_BACK`)

```http
GET /api/v1/admin/learner-emails/preview?kind=LIFECYCLE_EMAIL&userId=<id>&track=ONBOARDING&step=7
```

- Renders that step for the learner with their real suggestion or Next Step, whether or not they're in today's audience. `anchorDay` is the signup day for Onboarding, and the learner's last learning day for Win-back (today's key if they've never learned).
- **400:** `track` or `step` missing or invalid.

### Email preferences (L1)

- `data` and the PATCH body gain `lifecycleEmails: boolean`. A missing value reads as `true`.

### Scheduled Run (L1; L2 adds the Win-back sub-audiences)

- New job `LIFECYCLE_EMAIL`, with the same auth, errors, pacing, cap and switched-off behaviour as `DAILY_NUDGE`.
- **Sub-audiences**, walked in this order: `ONBOARDING` steps 1, 7, 14, 30, then `WIN_BACK` steps 1, 7, 14, 30. Each is walked in ascending learner id.
- **Cursor:** `<track>:<step>:<userId>`, meaning the last learner processed and the sub-audience they were in. Resuming continues that sub-audience after that id, then the ones after it.
- **New skip reasons:** `DAILY_NUDGE_AUDIENCE` (Win-back Day 1 and 7, learner has a Next Step).
- **Summary:** the standard response, plus `bySubAudience: { "<track>:<step>": { processed, sent } }` so dry runs show where the volume is.

## 12. Scheduling (L1)

| Workflow | Cron (UTC)                | Jobs, in order                                             |
| -------- | ------------------------- | ---------------------------------------------------------- |
| Daily    | `30 13 * * *` (19:00 IST) | `RETRY_FAILED`, then `DAILY_NUDGE`, then `LIFECYCLE_EMAIL` |

- `LIFECYCLE_EMAIL` gets its own loop and its own `maxSends`, with the same 100-call limit. A failing earlier job doesn't stop it from running.
