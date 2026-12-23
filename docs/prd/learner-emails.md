# PRD: Learner Emails: Completion Emails, Daily Nudges and Community Invites

> **Status:** ready-for-agent · **Specs:** [docs/specs/learner-emails](../specs/learner-emails/README.md), one per slice plus shared contracts (repo-only, no GitHub issues; tracked on PR #1429) · **Glossary:** [CONTEXT.md](../../CONTEXT.md): **Learner Email**, **Triggered Email** / **Scheduled Email**, **Completion Email**, **Daily Nudge**, **Next Step**, **Community Invite**, **Community Joined**, **Email Preference** · **Decision record:** [ADR 0004](../adr/0004-learner-emails-delivery-ledger.md)

## Problem Statement

Once a learner leaves a TBE tab, TBE has no way to bring them back to learning. Learners who finish a course or an interview sheet, often after weeks of effort, hear nothing from TBE. A course-completion email template exists but has never been wired up. A learner who learned yesterday and hasn't come back today gets no reminder of where they stopped, and loses the thread. The WhatsApp community, where learners help each other and hear about new content, is only linked from a few pages, so most learners never discover it.

The emails TBE does send today are account emails (welcome, enrollment confirmation, payments) and leaderboard emails at Period Close. The only control a learner has is a single "Leaderboard emails" toggle. There's also no shared way to send a new kind of email safely. Every sender re-implements its own idempotency, unsubscribe and configuration. Enrollment emails are fire-and-forget, which Vercel can silently drop, and nothing stops a test deployment from emailing real learners.

## Solution

Three new kinds of **Learner Email**, built on one reusable foundation that makes the next kind cheap to add:

- **Completion Email** (Triggered). Moments after a learner finishes a course or an interview sheet, they get a congratulatory email. Course emails link to their certificate; both suggest what to do next. A learner gets at most one per course or sheet, ever, and nothing is sent for past completions.
- **Daily Nudge** (Scheduled, 19:00 IST). Goes to learners who did a Learning Action in the previous 7 days, have a started-but-unfinished course or interview sheet, and haven't learned yet today. It points them at their **Next Step** with a one-click deep link and shows how many of the last 7 days they learned. Learners who already learned today never get it, and it stops by itself after 7 days without learning.
- **Community Invite** (Scheduled, Sunday 11:00 IST). Invites learners who signed up or learned in the last 90 days to the TBE WhatsApp community. The Join button goes through a TBE link that records the learner as **Community Joined**, and invites stop after that or after 4 invites.

Learners control every kind from a new **Email preferences** section on their profile. The existing leaderboard email toggle moves there with its current value. Every Learner Email carries a one-click unsubscribe link for its kind and one for all Learner Emails, and neither needs a login. A learner never gets more than one Scheduled Email per IST day.

Admins get three new **Site Settings** (Completion Emails, Daily Nudges, Community Invites), all off by default, so the release ships dark. They can preview any Learner Email for any learner without sending it, and dry-run each scheduled job to see how many learners it would reach before switching it on. Every send is claimed in a **Delivery Ledger** before it goes out, so retries, overlapping runs and double clicks can never send a duplicate ([ADR 0004](../adr/0004-learner-emails-delivery-ledger.md)). Outside production, Learner Emails only reach an explicit allowlist.

## User Stories

### Celebrating completions

1. As a learner who just finished the last required step of a course (a chapter, or a required mini project), I want a congratulatory email within moments, so that finishing feels recognised.
2. As a learner who just ticked the last question of an interview sheet, I want a congratulatory email, so that finishing every question of a sheet feels like the achievement it is.
3. As a learner who finished a course, I want the email to take me to my certificate, so that I can collect and share proof of my work.
4. As a learner who finished a course or sheet, I want the email to suggest where to go next, so that I keep my momentum.
5. As a learner who un-ticks and re-ticks the last chapter or question, or edits a mini project submission, I want no second email, so that TBE never feels spammy.
6. As a learner who finished courses before this launched, I want no flood of late congratulations, so that the emails always feel timely.
7. As a learner, I want ticking a chapter or question, or submitting a mini project, to work even if the email fails, so that email problems never get in the way of learning.
8. As a learner who finishes several courses, I want one email per course or sheet, so that each achievement is recognised on its own.
9. As a learner, I want my name and the course or sheet name to appear correctly in the email, so that it feels personal and professional.

### Daily Nudge

10. As a learner who learned recently but hasn't learned yet today, I want an evening email pointing at my exact next course step or question, so that getting started again takes one click.
11. As a learner who has already learned today, I want no nudge, so that TBE doesn't nag me about something I've already done.
12. As a learner, I want the nudge to say how many of the last 7 days I learned, so that I'm encouraged to keep the habit.
13. As a learner who hasn't learned for more than 7 days, I want daily emails to stop by themselves, so that I'm not pestered every day.
14. As a learner with several courses or sheets in progress, I want the nudge to point at the one I most recently worked on, so that it continues my current focus.
15. As a learner who has enrolled but never started anything, or has finished everything, I want no nudge, so that every email I get has something I can act on.
16. As a learner, I want the link in the nudge to open exactly the course step or question I should do next, so that I don't have to hunt for my place.
17. As a learner, I want at most one Daily Nudge per day even if the job runs again, so that I never get duplicates.
18. As a learner, I want the nudge to arrive around 7 PM IST, so that I still have time to learn that day.

### Community Invite

19. As a recently active or newly signed-up learner, I want a Sunday invitation to the TBE WhatsApp community, so that I can learn alongside peers.
20. As a learner who clicked Join, I want the invitations to stop, so that I'm not asked again.
21. As a learner who isn't interested, I want the invitations to stop after four at most, so that they never turn into spam.
22. As a learner who signed up long ago and hasn't learned in months, I want no community invitations, so that TBE respects my inactivity.
23. As a learner, I want the Join button to open the WhatsApp community directly, so that joining takes one tap.
24. As a learner who gets the Sunday invite, I want no Daily Nudge that evening, so that I never get two Scheduled Emails on the same day.

### Learner control

25. As a learner, I want to turn each kind of Learner Email on or off from my profile, so that I only get what I find useful.
26. As a learner, I want a one-click unsubscribe link in every Learner Email that turns that kind off without logging in, so that opting out is effortless.
27. As a learner, I want an "unsubscribe from all" link, so that I can stop every Learner Email at once.
28. As a learner who just unsubscribed, I want a page confirming what I turned off and where to turn it back on, so that I trust it worked.
29. As a learner, I want my existing leaderboard email choice kept and shown with my other email choices, so that all my email settings are in one place.
30. As a learner, I want account emails (sign-in, enrollment confirmation, payments) to be unaffected by these choices, so that I never miss something important.
31. As a learner, I want my choice to apply to the very next email, so that turning something off takes effect immediately.
32. As a learner, I want every Learner Email to say why I'm getting it, so that it never feels random.

### Admin and operations

33. As an admin, I want each kind of Learner Email to be off by default and switchable per environment from Site Settings, so that the release ships dark and rollout is gradual.
34. As an admin, I want switching a kind off to stop its sends within minutes, so that I can react to a problem without a deploy.
35. As an admin, I want a dry run of a scheduled job that reports how many learners would get it, so that I can check volume before switching it on, even while it's switched off.
36. As an admin, I want a cap on sends per run, so that we never exceed our email provider's quota.
37. As an admin, I want to preview any Learner Email for a specific learner without sending it, so that I can review copy, personalisation and links.
38. As an admin, I want every run to report how many emails were sent, how many were skipped (with a reason for each) and how many failed, so that I can see what happened.
39. As an admin, I want Dev, Preview and local environments to email only allowlisted addresses (and nobody if the allowlist isn't set), so that testing can never reach real learners.
40. As an admin, I want to re-run a scheduled job safely after a failure or a partial run, so that it picks up where it stopped without sending duplicates.
41. As an admin, I want Completion Emails the email service rejected to be retried automatically within a day, so that a brief outage doesn't lose a celebration.
42. As an admin, I want the scheduled jobs to run on a fixed IST schedule without anyone triggering them, so that the emails go out reliably.
43. As an admin, I want to trigger a scheduled job by hand, with dry-run and cap options, so that I can test it or catch up after an outage.

### Developers

44. As a developer, I want to add a new kind of Learner Email by adding one catalog entry and one template, so that future emails are cheap and consistent.
45. As a developer, I want one function that sends any Learner Email and always enforces the Site Setting, the Email Preference, the recipient allowlist and at-most-once delivery, so that no caller can bypass them by accident.
46. As a developer, I want the Delivery Ledger to record every Learner Email attempt, so that "did this learner get that email?" has a definitive answer.
47. As a developer, I want scheduled runs to work in resumable batches within the serverless time limit, so that a growing audience never breaks the job.
48. As a developer, I want the database to enforce the one-Scheduled-Email-per-day rule, so that overlapping runs can't break it.
49. As a developer, I want Next Step deep links built from the same URL helpers the apps and Site Search use, so that email links never drift from real pages.

## Implementation Decisions

### Email Catalog

- One registry, the **Email Catalog**, defines every kind of Learner Email. It's the only place a kind's rules live, in the same spirit as the product catalog for payments. v1 has three kinds: `COMPLETION_EMAIL`, `DAILY_NUDGE` and `COMMUNITY_INVITE`. Leaderboard emails stay on Period Close, which has its own claim-before-send idempotency, but they take part in Email Preferences and "unsubscribe from all".
- Each entry declares the shape below. Adding a kind means adding an entry, a template and (for Scheduled Emails) an audience.

```ts
type LearnerEmailKind = "COMPLETION_EMAIL" | "DAILY_NUDGE" | "COMMUNITY_INVITE";
type EmailPreferenceKey =
  "completionEmails" | "dailyNudges" | "communityInvites" | "leaderboardEmails";

interface LearnerEmailDefinition<Context> {
  kind: LearnerEmailKind;
  cadence: "TRIGGERED" | "SCHEDULED";
  preference: Exclude<EmailPreferenceKey, "leaderboardEmails">;
  siteSetting: "completionEmails" | "dailyNudges" | "communityInvites";
  /** Unique per occasion; claiming it is what makes a send at-most-once. */
  deliveryKey: (learnerId: string, context: Context, now: Date) => string;
  render: (
    learner: { name: string },
    context: Context,
    links: LearnerEmailLinks,
  ) => { subject: string; html: string };
  /** Ledger rows of recurring kinds expire; Completion Email rows are kept forever. */
  retentionDays?: number;
  /** Runs after a confirmed send (e.g. counting Community Invites). */
  onSent?: (learnerId: string, context: Context) => Promise<void>;
}
```

- Delivery keys:
  - Completion Email: `COMPLETION_EMAIL:<learner>:COURSE:<courseId>` or `COMPLETION_EMAIL:<learner>:INTERVIEW_SHEET:<sheetId>`. There's no date, so it's once ever.
  - Daily Nudge: `DAILY_NUDGE:<learner>:<IST day, e.g. 2026-12-06>`.
  - Community Invite: `COMMUNITY_INVITE:<learner>:<ISO week, e.g. 2026-W49>`.

### Delivery Ledger

- A new collection records one row per Learner Email occasion: `key` (unique), `kind`, `userId`, `status` (`CLAIMED` → `SENT` | `FAILED`), `scheduledDay` (IST day, set only for Scheduled Emails), `attempts`, `failure` (`REJECTED` | `TIMEOUT` | `ERROR` plus a message), the `context` needed to re-render a retry, `sentAt`, and `expiresAt`.
- Indexes:
  - unique `key`, so each occasion can only be claimed once;
  - unique `{userId, scheduledDay}` where `scheduledDay` exists, so the database enforces at most one Scheduled Email per learner per IST day;
  - `{status, kind, createdAt}` for the retry sweep;
  - a TTL index on `expiresAt`. Daily Nudge and Community Invite rows expire after 180 days. Completion Email rows have no `expiresAt` and are kept forever, because they're the once-ever guarantee.
- A row is created (claimed) **before** the email service is called. Two attempts at the same claim (overlapping runs, retries, double clicks) resolve to exactly one owner. A duplicate on `key` is skipped as `ALREADY_SENT`; a duplicate on the day index is skipped as `DAILY_LIMIT`.
- What happens when a send fails:

| Cadence   | Email service rejected or errored                                             | Timed out (outcome unknown)  |
| --------- | ----------------------------------------------------------------------------- | ---------------------------- |
| Triggered | Mark `FAILED`; retried by the next scheduled run within 24 h, at most 3 tries | Mark `FAILED`, never retried |
| Scheduled | Release the claim (delete the row) so a re-run that day can try again         | Mark `FAILED`, never retried |

- The email client reports whether a failure was a timeout. That's a small, backwards-compatible addition to its response.

### Learner Email Sender

- One entry point, `sendLearnerEmail({ kind, userId, context, now?, dryRun?, settings? })`. It returns `SENT`, `DRY_RUN`, `FAILED`, or `SKIPPED` with a reason from `SWITCHED_OFF | NO_EMAIL | UNSUBSCRIBED | NOT_ALLOWLISTED | ALREADY_SENT | DAILY_LIMIT`. It **never throws**, so a failure can't fail the learning action that triggered it.
- The checks run in this order: Site Setting on (skipped in dry runs) → learner exists and has an email → Email Preference not off → recipient allowed in this environment → claim the ledger key → render → send through the existing email client → record the outcome → run `onSent`.
- Callers that send in bulk pass pre-fetched `settings` so the switch is read once per batch. Triggered callers let the Sender read the switch itself.
- From name and address follow the existing account emails ("TBE", `FROM_EMAIL`).

### Completion triggers

- **Course:** a learner finishes a Course Step by ticking a Chapter or submitting a Mini Project. Both routes go through one course-progress service, which recomputes the learner's course completion from the course's current steps. A course is complete when every **required** Course Step is done. When a request finishes a step and moves the course from not complete to complete, the service awaits a Completion Email for that course. Submitting an optional Mini Project, or editing a submission, on an already-complete course sends nothing.
- **Interview sheet:** both question-toggle routes already detect a finished sheet for the sheet-completion points. When a toggle marks a question complete, every question in the learner's progress is complete, and that progress covers every question in the sheet, the route awaits a Completion Email for that sheet.
- Detection mirrors the gamification bonus logic: the state after the request plus the once-ever delivery key. Repeat clicks are harmless.
- The send is inline and awaited, not fire-and-forget ([ADR 0004](../adr/0004-learner-emails-delivery-ledger.md)). The common path, where nothing has just been finished, adds no database work. A finishing click adds roughly one email round trip.
- No backfill. Finishes from before launch, or from while Completion Emails were switched off, never get an email later.
- Content: course emails have a "Get your certificate" button to the course's learn page, which generates the certificate automatically once every required Course Step is done, plus a link to explore more courses. Sheet emails link back to the sheet and to explore more sheets.

### Daily Nudge audience and Next Step

- "Did a Learning Action on day D" means the learner has a **Daily Period Score above 0 for D**. That read is index-backed and consistent with the leaderboard's definition of learning.
- The audience on IST day D is: learners with a Daily Period Score above 0 on any of D-7 … D-1, minus learners with one above 0 on D. It's then narrowed to learners who have a Next Step. Learners are processed in ascending id order so a run can resume from a cursor.
- **Next Step:** among the learner's courses and interview sheets that are started (at least one Course Step or question done) but not finished, take the one with the most recent progress. Its Next Step is the first unfinished required Course Step or question in content order. Optional steps are never a Next Step. A Paid Course whose Next Step is a Locked Step for the learner is skipped, so a nudge never sends a learner to a paywall. Links reuse the existing app deep links: a Course Step opens the course learn page at that step, and an interview question opens the sheet with its question slug, built by the same helper the sheet page and Site Search use.
- The email shows the course or sheet name, the Next Step's title, progress such as "7 of 12 steps", and "you learned on N of the last 7 days". All of it comes from the same reads, with no extra streak query. The product's visit streak is a separate measure and is deliberately not quoted.

### Community Invite audience and Community Joined

- The audience is learners who signed up in the last 90 days or had a Daily Period Score above 0 on any of the last 90 days, who aren't Community Joined, have had fewer than 4 invites, and haven't turned Community Invites off.
- Learner records gain `community.invitesSent`, `community.lastInvitedAt` and `community.joinedAt`. The invite count only goes up after a confirmed send, through the catalog's `onSent`.
- The Join button points at a TBE endpoint carrying a signed token. A valid token sets `community.joinedAt` (first click only), and any request, valid or not, is then redirected to the WhatsApp community link that's already in shared constants. A bad token never blocks someone from joining.

### Scheduled Run

- `POST /api/v1/learner-emails/run` is protected by the admin JWT or the `x-admin-secret` header, like Period Close. Body: `{ job: "DAILY_NUDGE" | "COMMUNITY_INVITE" | "RETRY_FAILED", cursor?, dryRun?, maxSends? }`. Response data: `{ job, dryRun, processed, sent, failed, skipped: { [reason]: count }, cursor, done }`.
- Each call stops starting new learners once a time budget (about 40 s) has passed, comfortably inside the API's 60 s limit, and returns a cursor. Calling again with that cursor resumes. Thanks to the ledger, re-running a finished job sends nothing new.
- Sends inside a batch run with small, bounded concurrency. `maxSends` caps how many emails one call sends. Each job also has a default cap per run, which can be overridden from the workflow, because the provider's daily quota is unknown.
- If the job's Site Setting is off, a real run returns at once with nothing sent. A dry run walks the audience and renders every email anyway, but claims and sends nothing, so volume can be measured before switching on.
- `RETRY_FAILED` retries Triggered Emails marked `FAILED` for a reason other than a timeout, created within the last 24 hours, with fewer than 3 attempts. It re-claims each one atomically.

### Scheduling

- Two GitHub Actions workflows, following the Period Close workflow:
  - **Daily** at 13:30 UTC (19:00 IST): `RETRY_FAILED`, then `DAILY_NUDGE`.
  - **Weekly** on Sundays at 05:30 UTC (11:00 IST): `COMMUNITY_INVITE`.
- Each workflow loops while `done` is false, passing the cursor and the remaining `maxSends`, with a hard iteration limit. Manual dispatch takes `dryRun` and `maxSends` inputs. The workflows use the existing API base URL variable and admin secret.
- GitHub cron can run 10–30 minutes late. That's acceptable for these emails.

### Email Preferences and unsubscribe

- Learner records gain `emailPreferences.completionEmails`, `emailPreferences.dailyNudges` and `emailPreferences.communityInvites`. A missing value counts as **on**, so existing learners need no migration, and audience queries treat "not false" as on. The leaderboard preference stays in its current field and appears as `leaderboardEmails`.
- `GET /api/v1/user/email-preferences` returns all four booleans for the authenticated learner. `PATCH` accepts any subset of them. The learner always comes from the verified token, never from a client-supplied id. The existing leaderboard-preferences endpoint keeps working unchanged.
- The profile page gets an **Email preferences** section with four toggles that update optimistically, mirroring the leaderboard settings. The "Leaderboard emails" toggle moves there, and the Leaderboard block keeps only visibility.
- `GET|POST /api/v1/learner-emails/unsubscribe?token=` turns off one kind, or every kind (including leaderboard emails) for an "all" token. It then shows a confirmation page naming what was turned off and linking to the profile to change it back. It works on GET for in-body one-click links and on POST for a future List-Unsubscribe-Post header.

### Signed links

- Unsubscribe and Community Join links carry non-expiring HMAC tokens derived from the existing auth secret, generalising the leaderboard unsubscribe token. Each token binds the learner id to one scope (`completionEmails`, `dailyNudges`, `communityInvites`, `all` or `community-join`) and can only do that one thing. Verification uses a timing-safe comparison. Existing leaderboard unsubscribe links in old emails keep working.

### Site Settings

- Three new Site Setting keys, `completionEmails`, `dailyNudges` and `communityInvites`, each defaulting to **off**, with a label and description shown on the existing Admin Site Settings page. No new admin UI.

### Non-production recipient guard

- A new server-only setting, `LEARNER_EMAIL_RECIPIENTS`. `*` means every learner and is set only in Production. A comma-separated list means only those addresses. Unset or empty means nobody, and every send is skipped as `NOT_ALLOWLISTED`. It fails closed: a mis-configured Dev or Preview deployment sends nothing rather than emailing real learners.

### Templates

- Every Learner Email reuses the existing branded base layout and the TBE voice. All learner- and content-provided text is HTML-escaped. A shared footer says why the learner is getting the email and has "Unsubscribe from <kind>", "Unsubscribe from all TBE learner emails" and "Manage email preferences" links.
- Subjects are short and personal, e.g. "🏆 You finished <course>!", "<first name>, your next step in <course> is waiting", "Come learn with us on WhatsApp 👋". The final copy is reviewed in the rollout slice through the admin preview.

### Admin preview

- `GET /api/v1/admin/learner-emails/preview?kind=&userId=` (plus `courseId` / `sheetId` for Completion Emails) renders the real email for that learner as HTML, with real Next Step and links, without claiming or sending. It's admin-only.

## Testing Decisions

- **What makes a good test here:** it asserts behaviour a learner or admin would notice, through each module's public interface. For example: finishing a course twice sends exactly one email; a learner with Daily Nudges off is skipped; a second Scheduled Email on the same IST day is skipped; a dry run claims and sends nothing; an invalid token changes nothing. Tests don't assert internal call order or private helpers. The email service is the only thing faked, at the email client boundary, so the ledger, preferences and switches are all exercised for real.
- **Integration tests (in-memory MongoDB):**
  - Learner Email Sender: switch off, unsubscribed, not allowlisted, at-most-once under concurrent claims, the daily limit across kinds, and each failure path from the failure table.
  - Delivery Ledger: unique key and daily index, retry re-claim, TTL fields by kind.
  - Audiences and Next Step: the Daily Nudge window and the "learned today" exclusion, most-recent-progress selection, content order, the Community Invite 90-day / joined / 4-invite rules.
  - Scheduled Run: resumable cursor, time budget, `maxSends`, dry run, switched-off short-circuit, `RETRY_FAILED` rules.
  - Prior art: the Period Close, Learning Award and Point Ledger integration tests and their shared in-memory Mongo helper.
- **Unit tests:** signed links (round trip, scope binding, tampering, wrong secret) and templates (escaping, required links and footer per kind). Prior art: the leaderboard email and template unit tests.
- **No E2E.** By product-owner decision, the profile toggles and unsubscribe pages are verified by hand in the rollout slice.

## Out of Scope

- A List-Unsubscribe / List-Unsubscribe-Post email header. Our email service (Chitthi) currently accepts only from/to/subject/HTML; this follows once it supports custom headers.
- Open or click tracking, except the Community Join click.
- Winning back dormant learners (reactivation). The unused reactivation template stays unused, and this would be its own Email Kind.
- Halfway or percentage milestones, and Completion Emails for projects and DSA topics. There's no server-side completion signal for those yet.
- A weekly digest of new content or Champions.
- Moving welcome, enrollment, payment or leaderboard emails onto the Delivery Ledger.
- An admin dashboard of email statistics. Run responses and the ledger cover v1.
- Other channels (push, WhatsApp messages, in-app), localisation, A/B testing and per-learner send-time optimisation.

## Further Notes

- **Rollout (HITL slice):** set `LEARNER_EMAIL_RECIPIENTS` to the team on Dev and `*` on Prod. Review copy through the admin preview, then dry-run each scheduled job on Prod to see its volume. Switch on Completion Emails first, then Community Invites, then Daily Nudges, tuning the per-run cap against the provider quota.
- **PR stacking:** Site Settings came in with Site Search (#1427), which has merged to `development`, so this spec PR targets `development`. The implementation slices follow in their own PR(s), on top of it.
- **Superseded code:** the existing course-completion trigger and template were never called. The new Completion Email supersedes them, and removing them is a follow-up cleanup.
- **Known adjacent issues not fixed here:** enrollment emails are fire-and-forget and can be dropped by Vercel. The certificate creation endpoint trusts a client-supplied learner id. Neither affects Learner Emails.
- **Link scanners:** some corporate mail scanners prefetch links, which could trigger a one-click GET unsubscribe. Most of our learners use consumer Gmail, so this risk is accepted for parity with leaderboard emails, and a confirm-first page is the fallback if it shows up.
- **Deliverability:** sending is capped per run and limited to active learners on purpose. Spam complaints count against the whole sending domain, which account emails share.
