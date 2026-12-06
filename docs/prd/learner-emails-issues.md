# Learner Emails: implementation slices

Parent: [PRD: Learner Emails: Completion Emails, Daily Nudges and Community Invites](./learner-emails.md). These are tracer-bullet vertical slices: each one cuts through every layer it needs and is demoable on its own. Vocabulary follows [CONTEXT.md](../../CONTEXT.md), and the delivery design is recorded in [ADR 0002](../adr/0002-learner-emails-delivery-ledger.md).

**Testing:** per the PRD, integration tests (in-memory MongoDB) cover the Learner Email Sender, the Delivery Ledger, audiences and Next Step, and the Scheduled Run. Unit tests cover signed links and templates. There's no E2E; pages and UI are checked by hand in slice 7.

**Stacking:** Site Settings only exist on the Site Search branch (#1427). Until it merges, slices build on top of it.

| #   | Slice                                              | Type | Blocked by | Status |
| --- | -------------------------------------------------- | ---- | ---------- | ------ |
| 1   | Completion Email tracer bullet: finishing a course | AFK  | —          | todo   |
| 2   | Completion Email for interview sheets              | AFK  | 1          | todo   |
| 3   | Email preferences on the profile                   | AFK  | 1          | todo   |
| 4   | Daily Nudge                                        | AFK  | 1          | todo   |
| 5   | Community Invite and Community Joined              | AFK  | 4          | todo   |
| 6   | Retry rejected Completion Emails                   | AFK  | 1, 4       | todo   |
| 7   | Rollout on Dev and Prod                            | HITL | 1–6        | todo   |

---

## 1. Completion Email tracer bullet: finishing a course

**Type:** AFK · **User stories:** 1, 3–9, 26–28, 30–34, 37, 39, 44–46

### What to build

The thinnest end-to-end Learner Email. When a learner ticks the last chapter of a course, the chapter-toggle request sends them a Completion Email before it responds. It only sends if the **Completion Emails** Site Setting is on, the learner hasn't turned that Email Preference off, and their address is allowed in this environment. The email congratulates the learner and links to their certificate (the course learn page) and to more courses. Its footer says why they're getting it and has one-click links to unsubscribe from Completion Emails or from all Learner Emails. Those links need no login and land on a confirmation page.

This slice sets up:

- the Email Catalog, with the `COMPLETION_EMAIL` kind;
- the Delivery Ledger (claim before send, the once-ever key, failure handling);
- the Learner Email Sender;
- the fail-closed `LEARNER_EMAIL_RECIPIENTS` guard;
- the generalised signed links and the shared email footer;
- a timeout flag on the email client's response;
- the admin preview endpoint.

### Acceptance criteria

- [ ] A **Completion Emails** Site Setting exists, defaults to off, and appears with a label and description on the Admin Site Settings page.
- [ ] With the switch on and the learner allowed, ticking the last chapter of a course sends exactly one Completion Email. It names the learner and the course, has a "Get your certificate" link to that course's learn page, and has a link to explore more courses.
- [ ] Un-ticking and re-ticking that chapter, double clicks and concurrent requests never send a second Completion Email for that course. Finishing a different course sends one for that course.
- [ ] Ticking a chapter that doesn't finish the course sends nothing and adds no database reads to the request.
- [ ] If the switch is off, the Email Preference is off, or the address isn't allowed, nothing is sent and no ledger row is written. Switching on later never backfills.
- [ ] `LEARNER_EMAIL_RECIPIENTS` set to `*` sends to anyone. A comma-separated list sends only to those addresses. Unset or empty sends to nobody.
- [ ] When the email service rejects, errors or times out, the chapter toggle still succeeds with its normal response. A rejection leaves a `FAILED` ledger row, and a timeout is recorded as `FAILED` with reason timeout.
- [ ] "Unsubscribe from Completion Emails" turns that preference off without a login and shows a confirmation page naming it, with a link to the profile.
- [ ] "Unsubscribe from all" also turns off Daily Nudges, Community Invites and leaderboard emails.
- [ ] Tampered or wrong-scope tokens change nothing and show an "invalid link" page.
- [ ] Unsubscribe works on both GET and POST.
- [ ] Learner and course names are HTML-escaped in the email.
- [ ] Admins can preview the Completion Email for any learner and course as HTML, and nothing is claimed or sent. Non-admins get 401/403.
- [ ] Unsubscribe links in existing leaderboard emails still work.
- [ ] Integration tests cover the Sender (switch, preference, allowlist, once-ever under concurrency, every failure path) and the Ledger. Unit tests cover signed links and the template.

### Blocked by

None. It can start immediately, on top of the Site Search branch (#1427).

## 2. Completion Email for interview sheets

**Type:** AFK · **User stories:** 2, 5, 8

### What to build

When a learner ticks the last question of an interview sheet, from either question-toggle route, they get a Completion Email for that sheet. It goes through the same Sender, Site Setting, Email Preference and once-ever rules as courses. The email links back to the sheet and to more sheets, and the admin preview supports sheets.

### Acceptance criteria

- [ ] On either question-toggle route, the tick that completes every question of the sheet sends one Completion Email naming the sheet. "Every question" means the learner's progress covers all of the sheet's questions and all are done.
- [ ] Partial progress, or progress that doesn't cover every question of the sheet, sends nothing.
- [ ] Re-finishing a sheet never sends a second email. A learner's course and sheet Completion Emails are independent of each other.
- [ ] Sheet-completion points work exactly as before.
- [ ] An email failure never fails the question toggle.
- [ ] The admin preview renders the sheet variant.
- [ ] An integration test shows that finishing a sheet twice sends exactly one email. A template unit test covers the sheet variant.

### Blocked by

- Slice 1

## 3. Email preferences on the profile

**Type:** AFK · **User stories:** 25, 29, 31

### What to build

The shared profile page, which every app uses, gets an **Email preferences** section with four toggles: Completion Emails, Daily Nudges, Community Invites and Leaderboard emails. Each has a one-line description, updates immediately and rolls back if the save fails. The Leaderboard block keeps only the visibility toggle. A new authenticated endpoint reads and updates all four preferences. Leaderboard emails keep their existing stored value.

### Acceptance criteria

- [ ] `GET /api/v1/user/email-preferences` returns the four booleans for the learner in the token. Missing values read as on. Requests without a token get 401.
- [ ] `PATCH` accepts any non-empty subset of the four booleans, ignores any learner id the client sends, and returns the updated set. Invalid bodies get 400.
- [ ] `leaderboardEmails` reads and writes the existing leaderboard email field, and the leaderboard-preferences endpoint keeps working.
- [ ] The profile shows the Email preferences section with all four toggles. A flipped toggle updates immediately and stays changed after a reload. A failed save rolls the toggle back.
- [ ] The Leaderboard block no longer shows a "Leaderboard emails" toggle.
- [ ] Turning a preference off here stops the next email of that kind, checked against slice 1's Sender.

### Blocked by

- Slice 1

## 4. Daily Nudge

**Type:** AFK · **User stories:** 10–18, 35, 36, 38, 40, 42, 43, 47–49

### What to build

Every day at 19:00 IST, a GitHub Actions workflow drives the new Scheduled Run endpoint through the Daily Nudge audience in resumable batches. A learner is eligible if they had a Daily Period Score above 0 on one of the previous 7 IST days, have none today, and have a started-but-unfinished course or interview sheet. Each eligible learner gets one Daily Nudge pointing at their Next Step: the deep-linked chapter or question in the item they most recently made progress on. The nudge also shows "x of y done" and "you learned on N of the last 7 days".

This slice sets up:

- the **Daily Nudges** Site Setting;
- the audience and Next Step modules;
- the Scheduled Run endpoint, with a cursor, time budget, `maxSends`, a default cap, dry run and a short-circuit when switched off;
- the database rule allowing one Scheduled Email per learner per day;
- the template and the preview kind.

### Acceptance criteria

- [ ] A **Daily Nudges** Site Setting exists and defaults to off.
- [ ] `POST /api/v1/learner-emails/run` with `job: "DAILY_NUDGE"` requires the admin JWT or `x-admin-secret` (401/403 otherwise). It returns `{ job, dryRun, processed, sent, failed, skipped: { reason: count }, cursor, done }`.
- [ ] The audience is exactly the learners with a Daily Period Score above 0 on any of the previous 7 IST days, none above 0 today, and a Next Step. It excludes learners who learned today, last learned 8 or more days ago, haven't started anything, or have finished everything.
- [ ] The Next Step is the first unfinished chapter or question, in content order, of whichever started-but-unfinished course or sheet has the most recent progress. Its link opens that exact chapter on the course learn page, or that exact question on the sheet through the shared `?question=` slug helper.
- [ ] A learner gets at most one Daily Nudge per IST day, even across re-runs and overlapping runs, and none on a day they already got another Scheduled Email.
- [ ] A call stops starting new learners when its time budget runs out and returns a cursor. Resuming finishes the audience without duplicates. `maxSends` and the default per-run cap are respected.
- [ ] With the switch off, a real run returns immediately and sends nothing.
- [ ] A dry run walks the audience, renders every email and reports would-send counts without writing ledger rows or sending, even while the switch is off.
- [ ] When the email service rejects a Scheduled Email, its claim is released so a same-day re-run can retry it. A timed-out send is never retried.
- [ ] The daily workflow runs at 13:30 UTC and loops until `done`, with a hard iteration cap. It accepts `dryRun` and `maxSends` inputs for manual runs.
- [ ] The admin preview renders a learner's Daily Nudge, or reports that they have no Next Step.
- [ ] Integration tests cover the audience window, Next Step selection and ordering, the daily limit, resuming via cursor and time budget, `maxSends`, dry run and the switched-off short-circuit. A template unit test covers the nudge.

### Blocked by

- Slice 1

## 5. Community Invite and Community Joined

**Type:** AFK · **User stories:** 19–24, 42

### What to build

Every Sunday at 11:00 IST, a workflow runs the `COMMUNITY_INVITE` job. A learner gets one Community Invite if they signed up or learned (Daily Period Score above 0) in the last 90 days, aren't Community Joined, have had fewer than 4 invites, and haven't turned invites off. The Join button goes through a TBE endpoint that records Community Joined on the first valid click, then redirects to the WhatsApp community. Each confirmed send increments the learner's invite count. This slice adds the **Community Invites** Site Setting, the template and the preview kind.

### Acceptance criteria

- [ ] A **Community Invites** Site Setting exists and defaults to off.
- [ ] The audience follows the rules above: last 90 days, not joined, fewer than 4 invites, preference on. A learner who signed up before the 90-day window and hasn't learned within it is excluded.
- [ ] A confirmed send increments the invite count and sets the last-invited time. A failed or skipped send doesn't.
- [ ] A learner never gets two invites in the same ISO week or more than 4 in total.
- [ ] A learner who gets the Sunday invite gets no Daily Nudge that day, because both share the daily limit.
- [ ] The Join link with a valid token sets Community Joined once and redirects to the WhatsApp community. With an invalid or missing token it still redirects but records nothing. Joined learners get no further invites.
- [ ] The weekly workflow runs on Sundays at 05:30 UTC, with the same loop and the same dry-run and cap inputs.
- [ ] The admin preview renders a Community Invite.
- [ ] Integration tests cover the audience rules, invite counting and how the Join endpoint changes the audience. Unit tests cover the join token and the template.

### Blocked by

- Slice 4

## 6. Retry rejected Completion Emails

**Type:** AFK · **User stories:** 41

### What to build

A `RETRY_FAILED` job on the run endpoint retries Triggered Emails that the email service rejected or errored on. Timeouts are never retried. It only picks up rows created in the last 24 hours with fewer than 3 attempts, re-claims each one atomically and re-renders it from the stored context. The daily workflow runs this job before the Daily Nudge.

### Acceptance criteria

- [ ] Completion Emails rejected or errored in the last 24 hours with fewer than 3 attempts are retried. A successful retry marks the row `SENT`; a failed one increments its attempts.
- [ ] Timed-out rows, rows older than 24 hours and rows with 3 attempts are never retried, and `SENT` rows are never resent.
- [ ] Concurrent retry runs never send the same row twice.
- [ ] Every retry checks the Site Setting, the Email Preference and the recipient guard again.
- [ ] The daily workflow calls `RETRY_FAILED` before `DAILY_NUDGE`, and a dry run reports what would be retried.
- [ ] Integration tests cover every rule above.

### Blocked by

- Slice 1
- Slice 4

## 7. Rollout on Dev and Prod

**Type:** HITL · **User stories:** 33, 35–37, 39 (and a hand check of the rest)

### What to build

Turn Learner Emails on safely: configure each environment, review the emails, measure the volume, then switch the kinds on one at a time.

### Acceptance criteria

- [ ] `LEARNER_EMAIL_RECIPIENTS` is set to the team's addresses on Dev and Preview, and to `*` on Prod. The GitHub Actions API URL variable and admin secret are in place.
- [ ] Each kind (course and sheet Completion Email, Daily Nudge, Community Invite) has been reviewed through the admin preview: copy, subject, personalisation and every link, in desktop and mobile mail clients. Unsubscribe and Join links have been tested end-to-end on Dev.
- [ ] The Email preferences section has been checked by hand on the profile at desktop and mobile sizes.
- [ ] Prod dry runs of `DAILY_NUDGE` and `COMMUNITY_INVITE` are recorded, and the per-run caps are set from the provider's actual quota.
- [ ] Prod is switched on in this order: Completion Emails, then Community Invites, then Daily Nudges. Run reports, bounces and complaints are watched for a few days before each next step.

### Blocked by

- Slices 1–6
