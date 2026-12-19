# L1: Onboarding Sequence

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1–6, 13–21

## Parent

[PRD: Lifecycle Emails](../../prd/lifecycle-emails.md). Contract additions: [00-contracts.md](./00-contracts.md). Base contracts: [Learner Emails](../learner-emails/00-contracts.md). Index: [README](./README.md).

## What to build

Every evening, learners who signed up 1, 7, 14 or 30 IST days ago and have never done a Learning Action get one Onboarding email. It offers the course or interview sheet they enrolled in but haven't started, or else sends them to explore.

This is the first Lifecycle Email, so this slice also adds everything the kind needs, all from [00-contracts](./00-contracts.md):

- the `lifecycleEmails` Site Setting, off by default, on the Admin Site Settings page ([§1](./00-contracts.md#1-names-l1));
- the `lifecycleEmails` Email Preference: the field, the fifth toggle on the profile's Email preferences section, and the email-preferences endpoint ([§2](./00-contracts.md#2-learner-record-fields-l1), [§11](./00-contracts.md#email-preferences-l1));
- the `lifecycleEmails` signed-link scope, with `all` covering it ([§7](./00-contracts.md#7-signed-links-l1));
- the `LIFECYCLE_EMAIL` catalog entry, delivery key and template ([§3](./00-contracts.md#3-delivery-ledger-l1), [§8](./00-contracts.md#8-email-catalog-l1-l2), [§9](./00-contracts.md#9-templates-l1-l2));
- the `LIFECYCLE_EMAIL` run job with the Onboarding sub-audiences, and its step in the daily workflow ([§11](./00-contracts.md#scheduled-run-l1-l2-adds-the-win-back-sub-audiences), [§12](./00-contracts.md#12-scheduling-l1));
- the `LIFECYCLE_EMAIL` admin preview for `track=ONBOARDING` ([§11](./00-contracts.md#admin-preview-l1-l2-adds-win_back));
- the users `{ createdAt: 1 }` index.

Update the [Learner Emails contracts](../learner-emails/00-contracts.md) in the same PR so the names, tables and endpoints there include the new kind.

### Onboarding audience, for IST day D and step N

1. `D` is the IST `DAILY` key at `now`. `anchor` is the key N days before it.
2. Read learners whose `createdAt` falls inside IST day `anchor`, in ascending id after the cursor, in pages of 50.
3. Drop learners with a `DAILY` Period Score above 0 on any key from `anchor` to `D`, read for the page through the `{ type, periodKey, userId }` index. Never scan Point Events or a learner's whole score history.
4. **Suggestion:** among the learner's enrollments in **PUBLISHED** courses and their interview-sheet progress, take the most recently updated one with nothing finished. Its URL is its first chapter or question in content order ([§10](../learner-emails/00-contracts.md#10-urls-and-time-keys)). Reuse the Next Step loaders; don't add a query per learner.
5. Send through the Sender with `{ track: "ONBOARDING", step: N, anchorDay: anchor, dayKey: D, suggestion? }` and the page's pre-read Site Settings.

### Tests to write

Integration (in-memory MongoDB, email client faked, clock injected):

1. **Audience:**
   - signing up on D-1, D-7, D-14 or D-30 puts a never-learned learner into that step;
   - signing up on D-2, D-8 or D-31 puts them in none;
   - a Daily Period Score above 0 on any day since signup, including today, takes them out;
   - a score of 0 or below doesn't count as learning;
   - a signup just before and just after IST midnight lands on the right IST day.
2. **Suggestion:** an unstarted enrollment of a published course, or an untouched sheet, is offered with its first chapter or question link; an unpublished course isn't; with neither, the email links to explore courses and explore sheets.
3. **Once per step:** a re-run on the same day sends nothing new (`ALREADY_SENT`), and the next day's run doesn't send a missed step.
4. **Daily limit:** a learner who already got a Daily Nudge or Community Invite today is skipped as `DAILY_LIMIT`.
5. **Preferences:** `lifecycleEmails: false` skips as `UNSUBSCRIBED`; the `lifecycleEmails` unsubscribe link and the `all` link both set it to `false`.
6. **Run:** the `<track>:<step>:<userId>` cursor resumes across steps with no duplicates; `maxSends`, the time budget, dry runs (including `bySubAudience`) and the switched-off short-circuit behave as for `DAILY_NUDGE`.

Unit:

7. The Onboarding template for each step: escaped names, the right subject, the suggestion button or both explore links, and the footer with its reason and the "start and come-back emails" unsubscribe link.
8. The `lifecycleEmails` token round-trips and can't be used for another scope.

## Acceptance criteria

- [ ] A **Lifecycle Emails** Site Setting exists and defaults to off.
- [ ] The profile's Email preferences section shows a fifth toggle, "Start and come-back emails", backed by `lifecycleEmails` in the email-preferences endpoint. A missing value reads as on.
- [ ] `POST /api/v1/learner-emails/run` accepts `job: "LIFECYCLE_EMAIL"` and walks the four Onboarding sub-audiences in order, following [§11](./00-contracts.md#scheduled-run-l1-l2-adds-the-win-back-sub-audiences).
- [ ] The audience for step N is exactly the learners who signed up on IST day D-N and have never learned. It's read through indexes only.
- [ ] Each step is sent at most once per learner, only on its exact day, never on a day the learner already got another Scheduled Email, and never later to make up for a missed day.
- [ ] The daily workflow runs `LIFECYCLE_EMAIL` after `DAILY_NUDGE`, in its own loop.
- [ ] The admin preview renders any Onboarding step for any learner.
- [ ] The Learner Emails contracts include `LIFECYCLE_EMAIL` and the `lifecycleEmails` preference, Site Setting and scope.
- [ ] Tests 1–8 above pass.

## Blocked by

- [Learner Emails S3: Email preferences on the profile](../learner-emails/03-email-preferences.md)
- [Learner Emails S4: Daily Nudge](../learner-emails/04-daily-nudge.md)
