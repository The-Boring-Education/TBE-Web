# S1: Completion Email tracer bullet: finishing a course

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 3–9, 26–28, 30–34, 37, 39, 44–46

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

The thinnest end-to-end Learner Email. When a learner finishes the last required **Course Step** of a course, by ticking a Chapter or submitting a required Mini Project, that request sends them a Completion Email before it responds. It only sends when the **Completion Emails** Site Setting is on, the learner hasn't turned that Email Preference off, and the recipient guard allows their address. The email congratulates the learner and links to their certificate and to more courses. Its footer says why they're getting it and has one-click unsubscribe links that need no login.

This slice lays the foundation every later slice reuses:

- **Site Setting:** `completionEmails` with label and description, off by default ([§1](./00-contracts.md#1-names)).
- **Learner fields:** the `emailPreferences` fields, all three keys, since "unsubscribe from all" sets them ([§2](./00-contracts.md#2-learner-record-fields)).
- **Delivery Ledger:** collection, delivery keys, indexes and failure handling for Triggered Emails. The per-day index comes in S4 ([§3](./00-contracts.md#3-delivery-ledger)).
- **Learner Email Sender:** with the exact check order and outcomes ([§4](./00-contracts.md#4-learner-email-sender)).
- **Email client:** the `timedOut` flag ([§5](./00-contracts.md#5-email-client-timeout-flag)).
- **Recipient guard:** `LEARNER_EMAIL_RECIPIENTS` ([§6](./00-contracts.md#6-recipient-guard)).
- **Signed links:** the unsubscribe scopes ([§7](./00-contracts.md#7-signed-links)).
- **Email Catalog:** with the `COMPLETION_EMAIL` entry ([§8](./00-contracts.md#8-email-catalog)).
- **Templates:** the shared footer, escaping, first-name greeting and the course variant ([§9](./00-contracts.md#9-templates)).
- **Endpoints:** unsubscribe and admin preview, course only ([§11](./00-contracts.md#11-endpoints)).

### How course completion is detected

A learner finishes a Course Step in one of two ways: ticking a Chapter (`PATCH /api/v1/user/shiksha/course`) or submitting a Mini Project (`PUT /api/v1/user/shiksha/course/submission`). Both go through the same course-progress service (`lib/services/shiksha/courseProgress.ts`), which saves the step with `updateUserCourseChapterInDB`. That query recomputes the learner's course completion from the course's current steps. A course is complete when every **required** Course Step is done. Chapters are required unless an admin marks them optional, and Mini Projects are optional unless an admin marks them required.

Hook the Completion Email into that shared service so both routes get it. After the step is saved and any points are awarded, send a Completion Email only when the request **finished a step** (ticked a Chapter complete, or saved a Mini Project submission) **and moved the course from not complete to complete**. The query already has the course's completion before and after the save, so this needs no extra reads. Await the send. Neither route's response changes.

A learner without **Full Access** to a Paid Course can't finish it, because its Locked Steps are required and can't be completed.

The notifier loads the course's name and slug for the context, `{ item: { type: "COURSE", id, name, slug } }`. If the course can't be found, it logs and sends nothing.

Requiring the not-complete-to-complete change means that editing a submission, or submitting an optional Mini Project, on an already-finished course never sends an email, even for courses finished before launch. Un-ticking and re-ticking a step does move the course back through complete, so the once-ever delivery key is what keeps that harmless. There is no backfill.

### Tests to write

Integration tests use in-memory MongoDB with the shared helper the Period Close tests use. Only the email client is faked.

1. Finishing a course sends exactly one email. The ledger row is `SENT` with key `COMPLETION_EMAIL:<user>:COURSE:<course>` and no `expiresAt`.
2. A second send for the same course returns `ALREADY_SENT`, and the email client isn't called again.
3. Two concurrent sends for the same course produce one `SENT` and one `ALREADY_SENT`. The email client is called once.
4. With the switch off, the outcome is `SWITCHED_OFF` and no row is written.
5. With the preference off, the outcome is `UNSUBSCRIBED` and no row is written.
6. Recipient guard:
   - unset gives `NOT_ALLOWLISTED`;
   - a list without the learner gives `NOT_ALLOWLISTED`;
   - a list with the learner, in different case and with spaces, sends;
   - `*` sends.
7. Failure paths:
   - when the email client rejects, the row is `FAILED` / `REJECTED`;
   - when it times out, the row is `FAILED` / `TIMEOUT`;
   - when it throws, the row is `FAILED` / `ERROR`;
   - `sendLearnerEmail` resolves every time.
8. A dry run returns `DRY_RUN` with the subject. It writes no row, doesn't call the client, and works with the switch off.

Unit tests:

9. Signed links: a round trip for each unsubscribe scope. Tampering with the userId, scope or signature fails, a token for one scope fails for another, and a missing secret fails.
10. Course template: `<script>` in the learner or course name is escaped. The email has the certificate link (`/shiksha/<slug>/learn`), the explore-courses link, and all three footer links.

Integration, through the course-progress service (real course and enrollment in in-memory MongoDB, email client faked):

11. Finishing a course sends one email when the last required step is:
    - a Chapter tick;
    - a required Mini Project submission.
12. An optional step left unfinished doesn't hold the email back. Ticking the last required Chapter sends it.
13. On an already-complete course, nothing is sent and the email client isn't called when the learner:
    - submits an optional Mini Project;
    - edits a Mini Project submission.

## Acceptance criteria

- [ ] The **Completion Emails** Site Setting exists, defaults to off, appears with its label and description on the Admin Site Settings page, and can be changed through the existing admin write path.
- [ ] With the switch on and the learner allowed, finishing the last required Course Step of a course sends exactly one Completion Email, whether that step is a Chapter tick or a required Mini Project submission. Optional steps don't count. The email names the learner and the course, and has a "Get your certificate" link to that course's learn page and a link to explore more courses.
- [ ] Un-ticking and re-ticking that step, double clicks and concurrent requests never send a second Completion Email for that course. Finishing a different course sends one for that course.
- [ ] Finishing a step that doesn't finish the course sends nothing and adds no database reads to the request. The same applies to submitting an optional Mini Project or editing a submission on an already-complete course.
- [ ] If the switch is off, the preference is off, or the guard doesn't allow the address, nothing is sent and no ledger row is written. Switching on later never backfills.
- [ ] `LEARNER_EMAIL_RECIPIENTS` behaves as in [§6](./00-contracts.md#6-recipient-guard), and the variable is documented with the API's other env vars.
- [ ] If the email service rejects, errors or times out, the chapter toggle or submission still succeeds with its normal response. The ledger records `FAILED` with the matching reason.
- [ ] "Unsubscribe from Completion Emails" turns that preference off without a login. The confirmation page names it and links to the profile.
- [ ] "Unsubscribe from all" also turns off Daily Nudges, Community Invites and leaderboard emails.
- [ ] Tampered or wrong-scope tokens change nothing and get the 400 "Link not valid" page. Unsubscribe works on GET and POST, and other methods get 405.
- [ ] Learner and course names are HTML-escaped in the email.
- [ ] The admin preview returns `{ to, subject, html }` for any learner and course without claiming or sending. Without admin auth it returns 401/403.
- [ ] Unsubscribe links in existing leaderboard emails still work.
- [ ] Tests 1–13 above pass in the existing unit and integration suites.

## Blocked by

None. It can start immediately: branch from `feat/learner-emails`, which already contains #1427's Site Settings.
