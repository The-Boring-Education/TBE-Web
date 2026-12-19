# Learner Emails: shared contracts

Index: [README](./README.md) · PRD: [learner-emails.md](../../prd/learner-emails.md) · Decision: [ADR 0004](../../adr/0004-learner-emails-delivery-ledger.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md)

Every name and shape that more than one slice uses is defined here, once. Slice specs link to these sections instead of redefining them. Each section says which slice introduces it. If a slice needs to change a contract, it changes it here, in the same PR.

## 1. Names

```ts
type LearnerEmailKind = "COMPLETION_EMAIL" | "DAILY_NUDGE" | "COMMUNITY_INVITE";
type LearnerEmailCadence = "TRIGGERED" | "SCHEDULED";
type EmailPreferenceKey =
  "completionEmails" | "dailyNudges" | "communityInvites" | "leaderboardEmails";
type LearnerEmailSiteSetting =
  "completionEmails" | "dailyNudges" | "communityInvites";
```

| Kind                              | Cadence   | Email Preference    | Site Setting (default **off**) | Introduced |
| --------------------------------- | --------- | ------------------- | ------------------------------ | ---------- |
| `COMPLETION_EMAIL`                | TRIGGERED | `completionEmails`  | `completionEmails`             | S1         |
| `DAILY_NUDGE`                     | SCHEDULED | `dailyNudges`       | `dailyNudges`                  | S4         |
| `COMMUNITY_INVITE`                | SCHEDULED | `communityInvites`  | `communityInvites`             | S5         |
| Leaderboard emails (Period Close) | TRIGGERED | `leaderboardEmails` | none (unchanged)               | existing   |

Site Setting labels and descriptions, shown on the Admin Site Settings page:

| Key                | Label             | Description                                                                             |
| ------------------ | ----------------- | --------------------------------------------------------------------------------------- |
| `completionEmails` | Completion Emails | Emails learners the moment they finish a course or interview sheet.                     |
| `dailyNudges`      | Daily Nudges      | Sends the 19:00 IST nudge to recently active learners who haven't learned yet today.    |
| `communityInvites` | Community Invites | Sends the Sunday 11:00 IST invite to the TBE WhatsApp community, at most 4 per learner. |

## 2. Learner record fields

```ts
interface LearnerEmailFields {
  /** Introduced in S1. A missing value means "on". */
  emailPreferences?: {
    completionEmails?: boolean;
    dailyNudges?: boolean;
    communityInvites?: boolean;
  };
  /** Introduced in S5. */
  community?: {
    invitesSent?: number; // a missing value means 0
    lastInvitedAt?: Date;
    joinedAt?: Date; // Community Joined
  };
  /** Existing. Exposed as the `leaderboardEmails` preference. */
  leaderboard?: { emails?: boolean };
}
```

- Never write defaults for these fields, and never backfill them. Queries treat "not `false`" as on, e.g. `{ "emailPreferences.dailyNudges": { $ne: false } }`.

## 3. Delivery Ledger

A new collection holds one row per Learner Email occasion ([ADR 0004](../../adr/0004-learner-emails-delivery-ledger.md)). Introduced in S1.

```ts
interface LearnerEmailDeliveryRow {
  key: string; // unique delivery key, see the table below
  kind: LearnerEmailKind;
  userId: ObjectId;
  status: "CLAIMED" | "SENT" | "FAILED";
  attempts: number; // 1 when claimed; +1 for each retry re-claim (S6)
  context: Record<string, unknown>; // the kind's render context (§8), kept for retries and audits
  scheduledDay?: string; // IST day "YYYY-MM-DD", Scheduled Emails only (S4)
  failure?: { reason: "REJECTED" | "TIMEOUT" | "ERROR"; message: string };
  sentAt?: Date;
  expiresAt?: Date; // TTL; never set for COMPLETION_EMAIL
  createdAt: Date;
  updatedAt: Date;
}
```

| Kind               | Delivery key                                                                   | `scheduledDay` | `expiresAt`       |
| ------------------ | ------------------------------------------------------------------------------ | -------------- | ----------------- |
| `COMPLETION_EMAIL` | `COMPLETION_EMAIL:<userId>:COURSE:<courseId>` or `…:INTERVIEW_SHEET:<sheetId>` | not set        | not set (forever) |
| `DAILY_NUDGE`      | `DAILY_NUDGE:<userId>:<IST day>`                                               | IST day        | +180 days         |
| `COMMUNITY_INVITE` | `COMMUNITY_INVITE:<userId>:<IST week>`                                         | IST day        | +180 days         |

Indexes:

- `{ key: 1 }`, unique (S1).
- `{ status: 1, kind: 1, createdAt: 1 }`, for the retry sweep (S1; used in S6).
- `{ expiresAt: 1 }`, TTL with `expireAfterSeconds: 0` (S1).
- `{ userId: 1, scheduledDay: 1 }`, unique, partial on rows where `scheduledDay` exists (S4). This is the "one Scheduled Email per learner per IST day" rule.

**Claiming** means inserting the row with `status: "CLAIMED"`. A duplicate-key error on `key` gives `SKIPPED / ALREADY_SENT`. A duplicate on `{userId, scheduledDay}` gives `SKIPPED / DAILY_LIMIT`. Tell the two apart by the error's key pattern.

**Failures:**

| Cadence   | Email service rejected (`REJECTED`) or unexpected error (`ERROR`)                          | Timed out (`TIMEOUT`, outcome unknown)          |
| --------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Triggered | Row becomes `FAILED` with the reason; S6 retries it within 24 h, at most 3 attempts in all | Row becomes `FAILED` / `TIMEOUT`; never retried |
| Scheduled | Row is **deleted** (claim released), so a same-day re-run may try again                    | Row becomes `FAILED` / `TIMEOUT`; never retried |

`SENT` rows never change, and `COMPLETION_EMAIL` rows are never deleted.

## 4. Learner Email Sender

Every Learner Email goes through this one function. Introduced in S1.

```ts
function sendLearnerEmail<K extends LearnerEmailKind>(input: {
  kind: K;
  userId: string;
  context: LearnerEmailContext[K]; // §8
  now?: Date; // defaults to the current time
  dryRun?: boolean; // render only; never claims or sends
  settings?: SiteSettings; // batch callers pass the switches they already read
  retry?: { id: string; attempts: number }; // S6: existing completion row and observed attempt count
}): Promise<LearnerEmailOutcome>;

type LearnerEmailOutcome =
  | { status: "SENT"; key: string }
  | { status: "DRY_RUN"; key: string; subject: string }
  | { status: "FAILED"; key: string; reason: "REJECTED" | "TIMEOUT" | "ERROR" }
  | { status: "SKIPPED"; reason: LearnerEmailSkipReason };

type LearnerEmailSkipReason =
  | "SWITCHED_OFF"
  | "NO_EMAIL"
  | "UNSUBSCRIBED"
  | "NOT_ALLOWLISTED"
  | "ALREADY_SENT"
  | "DAILY_LIMIT";
```

The checks always run in this order:

1. The kind's Site Setting is on. Dry runs skip this check, so volume can be measured while a kind is off. Otherwise: `SWITCHED_OFF`.
2. The learner exists and has an email address. Otherwise: `NO_EMAIL`.
3. The kind's Email Preference isn't `false`. Otherwise: `UNSUBSCRIBED`.
4. The recipient guard (§6) allows the address. Otherwise: `NOT_ALLOWLISTED`.
5. **Dry run:** check, read-only, whether the key (or, for Scheduled Emails, the learner's IST day) is already taken. If it is, return `ALREADY_SENT` or `DAILY_LIMIT`. If not, render and return `DRY_RUN`. Nothing is written or sent.
6. Claim the ledger row (§3). For `RETRY_FAILED`, the retry audience already selected eligible rows, so dry runs render without checking for a duplicate key. Live retries atomically re-check eligibility and the observed attempt count before reclaiming the same row.
7. Render with links (§7, §9) and send through the existing email client (§5).
8. On success, mark the row `SENT` with `sentAt`, then run the kind's `onSent`. An `onSent` error is logged and doesn't change the outcome. On failure, apply the failure table (§3).

`sendLearnerEmail` **never throws**. Unexpected errors are logged with the API logger, reported to Sentry, and returned as `FAILED / ERROR`. A claimed row is then handled as in §3.

## 5. Email client timeout flag

Introduced in S1. The existing email client's response gains `timedOut?: boolean`. It's `true` when the request timed out (an axios timeout or `ECONNABORTED`) and absent otherwise. This is backwards compatible, so existing callers are unchanged.

## 6. Recipient guard

Introduced in S1. `LEARNER_EMAIL_RECIPIENTS` is a server-only variable read through the API's env config. Document it wherever the API's env vars are documented.

| Value                  | Who can receive Learner Emails                                            |
| ---------------------- | ------------------------------------------------------------------------- |
| `*`                    | Everyone. Set this **only in Production**.                                |
| `a@tbe.com, b@tbe.com` | Only those addresses, matched case-insensitively with whitespace trimmed. |
| unset or empty         | **Nobody.** Every send is `NOT_ALLOWLISTED`. The guard fails closed.      |

## 7. Signed links

Introduced in S1, generalising the leaderboard unsubscribe token. Leaderboard tokens and their endpoint are unchanged.

```text
key    = HMAC_SHA256(NEXTAUTH_SECRET, "learner-emails")
token  = base64url(userId) + "." + scope + "." + base64url(HMAC_SHA256(key, userId + ":" + scope))
scope  = completionEmails | dailyNudges | communityInvites | all | community-join
```

- Tokens don't expire. Verification uses a timing-safe comparison and returns `{ userId, scope }` or `null`. It returns `null` when the secret is missing, when any part has been tampered with, or when the scope is unknown. A token only works for its own scope.
- `<API origin>` is the API URL config with any trailing `/api/v1` removed, the same normalisation leaderboard emails use.
- Unsubscribe link: `<API origin>/api/v1/learner-emails/unsubscribe?token=<token>`, with scopes `completionEmails`, `dailyNudges`, `communityInvites` or `all` (S1).
- Community Join link: `<API origin>/api/v1/learner-emails/community?token=<token>`, with scope `community-join` (S5).

## 8. Email Catalog

Introduced in S1, with one entry added per kind.

```ts
interface LearnerEmailDefinition<K extends LearnerEmailKind> {
  kind: K;
  cadence: LearnerEmailCadence;
  preference: Exclude<EmailPreferenceKey, "leaderboardEmails">;
  siteSetting: LearnerEmailSiteSetting;
  deliveryKey(
    userId: string,
    context: LearnerEmailContext[K],
    now: Date,
  ): string;
  scheduledDay?(now: Date): string; // SCHEDULED kinds only
  retentionDays?: number; // unset = keep forever
  render(
    learner: { name: string },
    context: LearnerEmailContext[K],
    links: LearnerEmailLinks,
  ): { subject: string; html: string };
  onSent?(
    userId: string,
    context: LearnerEmailContext[K],
    now: Date,
  ): Promise<void>;
}

interface LearnerEmailLinks {
  unsubscribeKind: string; // this kind's scope
  unsubscribeAll: string;
  managePreferences: string; // the Platform profile page
  communityJoin?: string; // COMMUNITY_INVITE only
}

interface LearnerEmailContext {
  COMPLETION_EMAIL: {
    item: {
      type: "COURSE" | "INTERVIEW_SHEET";
      id: string;
      name: string;
      slug: string;
    };
  };
  DAILY_NUDGE: {
    dayKey: string; // IST day
    daysLearned: number; // 1–7: days in the previous 7 with a Daily Period Score above 0
    nextStep: NextStep;
  };
  COMMUNITY_INVITE: {
    weekKey: string; // IST week
    inviteNumber: number; // 1–4
  };
}

interface NextStep {
  itemType: "COURSE" | "INTERVIEW_SHEET";
  itemId: string;
  itemName: string;
  stepId: string; // chapter or question id
  stepTitle: string;
  url: string; // deep link (§10)
  done: number; // finished chapters or questions in the item
  total: number; // chapters or questions in the item's current content
}
```

## 9. Templates

- Every Learner Email uses the existing branded base layout. The sender is "TBE" at `FROM_EMAIL`, falling back to `hello@theboringeducation.com`, the same as account emails.
- Every learner- or content-supplied string (names, titles) is HTML-escaped.
- The greeting uses the first name, meaning the first whitespace-separated part of the name, or "there" if the name is empty.
- Every Learner Email ends with the same footer: "You're getting this because <reason>." · "Unsubscribe from <Kind label>" · "Unsubscribe from all TBE learner emails" · "Manage email preferences".

| Email                    | Subject                                            | Footer reason                          | Main button                                    |
| ------------------------ | -------------------------------------------------- | -------------------------------------- | ---------------------------------------------- |
| Completion Email, course | `🏆 You finished {course}!`                        | you finished a course on TBE           | "Get your certificate" → course learn page     |
| Completion Email, sheet  | `🎯 You finished {sheet}!`                         | you finished an interview sheet on TBE | "Back to {sheet}" → sheet page                 |
| Daily Nudge              | `{firstName}, your next step in {item} is waiting` | you've been learning on TBE this week  | "Continue: {stepTitle}" → Next Step            |
| Community Invite         | `Come learn with us on WhatsApp 👋`                | you're learning on TBE                 | "Join the TBE community" → Community Join link |

The final copy is reviewed in S7.

## 10. URLs and time keys

- **Platform origin:** the API's platform URL config, falling back to `https://www.theboringeducation.com`, with no trailing slash.

| Destination                     | Path                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Course learn page (certificate) | `/shiksha/<courseSlug>/learn`                                                                                       |
| Course chapter (Next Step)      | `/shiksha/<courseSlug>/learn?chapterId=<chapterId>`                                                                 |
| Explore courses                 | `/shiksha/explore`                                                                                                  |
| Interview sheet                 | `/interview-prep/<sheetSlug>`                                                                                       |
| Interview question (Next Step)  | `/interview-prep/<sheetSlug>?question=<slug>`, using the shared interview-question URL helper that Site Search uses |
| Explore sheets                  | `/interview-prep/explore`                                                                                           |
| Manage email preferences        | `/user/profile`                                                                                                     |
| WhatsApp community              | the shared community link constant                                                                                  |

- **IST day and week keys** come from the leaderboard's Period key helpers (`DAILY` → `YYYY-MM-DD`, `WEEKLY` → `YYYY-Www`), so Learner Email days line up with leaderboard Periods. "The previous 7 days" means the 7 `DAILY` keys before today's.
- **"Learned on day D"** means the learner has a `DAILY` Period Score above 0 for D.

## 11. Endpoints

### Unsubscribe (S1)

`GET|POST /api/v1/learner-emails/unsubscribe?token=<token>` responds with HTML and `Cache-Control: no-store`. No login is needed.

- **Valid token:** sets the scope's preference to `false`. The `all` scope sets all three `emailPreferences` and `leaderboard.emails` to `false`. Returns **200** "You're unsubscribed", naming what was turned off, with a "Manage email preferences" link and, unless the scope was `all`, an "Unsubscribe from all TBE learner emails" link.
- **Invalid token:** **400** "Link not valid". Nothing changes.
- **Other methods:** **405**.

### Admin preview (S1; S2, S4 and S5 add kinds)

```http
GET /api/v1/admin/learner-emails/preview?kind=COMPLETION_EMAIL&userId=<id>&courseId=<id>
GET /api/v1/admin/learner-emails/preview?kind=COMPLETION_EMAIL&userId=<id>&sheetId=<id>
GET /api/v1/admin/learner-emails/preview?kind=DAILY_NUDGE&userId=<id>
GET /api/v1/admin/learner-emails/preview?kind=COMMUNITY_INVITE&userId=<id>
```

- Auth: an admin JWT or `x-admin-secret`. Without one: 401/403.
- Response `data`: `{ to, subject, html }`, built from the learner's real data and real links.
- It **never** claims or sends, and it ignores the Site Setting, the Email Preference and the recipient guard.
- **400:** unknown kind, missing ids, or both `courseId` and `sheetId` (Completion Emails need exactly one). **404:** learner, course or sheet not found. **422:** the learner has no Next Step (Daily Nudge only).

### Email preferences (S3)

```http
GET   /api/v1/user/email-preferences
PATCH /api/v1/user/email-preferences      { "dailyNudges": false }
```

- `data`: `{ completionEmails: boolean; dailyNudges: boolean; communityInvites: boolean; leaderboardEmails: boolean }`. A missing value reads as `true`.
- **Auth:** the learner always comes from the verified token. No token: **401**.
- **PATCH body:** must contain at least one of the four keys, every one present must be a boolean, and unknown keys are rejected. Otherwise: **400**. A `userId` field is ignored rather than rejected, since the learner always comes from the token. `leaderboardEmails` reads and writes `leaderboard.emails`.
- **Other methods:** **405**.

### Scheduled Run (S4; S5 adds `COMMUNITY_INVITE`, S6 adds `RETRY_FAILED`)

```http
POST /api/v1/learner-emails/run
x-admin-secret: <ADMIN_SECRET>        (or an admin JWT)
Content-Type: application/json

{ "job": "DAILY_NUDGE", "cursor": "<optional>", "dryRun": false, "maxSends": 500 }
```

```json
{
  "job": "DAILY_NUDGE",
  "dryRun": false,
  "switchedOff": false,
  "processed": 120,
  "sent": 97,
  "failed": 1,
  "skipped": { "NO_NEXT_STEP": 15, "UNSUBSCRIBED": 4, "DAILY_LIMIT": 3 },
  "cursor": "665f0c…",
  "done": false
}
```

- **Errors:** 400 for an unknown or not-yet-shipped job, a non-boolean `dryRun` or a `maxSends` that isn't a positive integer. 401/403 without admin auth. 405 for other methods.
- **Order and cursor:** learners are processed in ascending id order, and `cursor` is the last one processed. For `RETRY_FAILED`, it's the last ledger row id. `done` is `true` once nothing is left.
- **Pacing:** each call stops starting new learners after a time budget of about 40 s, well inside the API's 60 s limit. It works in pages of 50 with at most 5 sends in flight, and always finishes at least one batch so every call makes progress.
- **Cap:** `maxSends` defaults to the job's per-run cap of 1000. Only `SENT` counts toward it (`DRY_RUN` in dry runs). Hitting the cap returns `done: false` with a cursor.
- **Switched off:** when the job's Site Setting is off and it's not a dry run, the call returns `{ switchedOff: true, done: true }` immediately, without reading the audience.
- Run summaries are logged with the API logger.

### Community Join (S5)

`GET /api/v1/learner-emails/community?token=<token>` always redirects (**302**) to the WhatsApp community link. A valid `community-join` token first sets `community.joinedAt`, but only if it isn't already set.

## 12. Scheduling

The workflows follow the existing Period Close workflow:

| Workflow | Cron (UTC)                   | Jobs, in order                     | Introduced                              |
| -------- | ---------------------------- | ---------------------------------- | --------------------------------------- |
| Daily    | `30 13 * * *` (19:00 IST)    | `RETRY_FAILED`, then `DAILY_NUDGE` | S4 (`DAILY_NUDGE`), S6 (`RETRY_FAILED`) |
| Weekly   | `30 5 * * 0` (Sun 11:00 IST) | `COMMUNITY_INVITE`                 | S5                                      |

- **Config:** the API base URL comes from `vars.API_URL`, falling back to `vars.LEADERBOARD_API_URL`, and the secret from `secrets.ADMIN_SECRET`. If either is missing, the workflow fails with a clear error.
- **Loop:** each job is called in a loop while `done` is `false`, passing the cursor and the remaining `maxSends`, with at most 100 calls per job. curl retries up to 3 times, every response is printed, and the job timeout is 30 minutes.
- **Manual runs:** `workflow_dispatch` takes `dryRun` (boolean, default `false`) and an optional `maxSends`.
