# S2: Completion Email for interview sheets

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 2, 5, 8

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

When a learner ticks the last question of an interview sheet, they get a Completion Email for that sheet. This works from either question-toggle route. It goes through the same Sender, Site Setting, Email Preference and once-ever rules as course Completion Emails from S1, and its context type is `INTERVIEW_SHEET` ([§8](./00-contracts.md#8-email-catalog)). The email links back to the sheet and to more sheets ([§9](./00-contracts.md#9-templates), [§10](./00-contracts.md#10-urls-and-time-keys)). The admin preview accepts `sheetId` ([§11](./00-contracts.md#11-endpoints)).

### How sheet completion is detected

Both question-toggle routes, `PATCH /api/v1/user/interview-prep/sheet` and `PATCH /api/v1/user/interview-prep`, already work out the sheet-completion points after each toggle. After the question update and points succeed, a route sends a Completion Email only when all of these are true:

1. The request **marked the question complete**.
2. Every question in the learner's updated sheet progress is complete.
3. The learner's progress covers **every question in the sheet's current content**. The notifier loads the sheet's name, slug and question count to check this.

The send is awaited and never fails the toggle, and the responses are unchanged. The sheet-completion points are untouched. Steps 1–2 use data the route already holds, so the sheet is only read when every question the learner has is done.

### Tests to write

Integration (in-memory MongoDB, email client faked):

1. Finishing a sheet sends one email, with key `COMPLETION_EMAIL:<user>:INTERVIEW_SHEET:<sheet>`.
2. Re-finishing the same sheet returns `ALREADY_SENT`.
3. Progress that's all done but missing some of the sheet's questions sends nothing.
4. A course and a sheet finished by the same learner each send one email, because they have distinct keys.

Unit:

5. Sheet template: names are escaped. The email has the "Back to {sheet}" link (`/interview-prep/<slug>`), the explore-sheets link, and the footer links.

## Acceptance criteria

- [ ] On either question-toggle route, the tick that completes every question of the sheet sends one Completion Email naming the sheet. "Every question" means the learner's progress covers all of the sheet's questions and all are done.
- [ ] Partial progress, or progress that doesn't cover every question of the sheet, sends nothing.
- [ ] Re-finishing a sheet never sends a second email. A learner's course and sheet Completion Emails don't affect each other.
- [ ] Sheet-completion points and both routes' responses are unchanged.
- [ ] An email failure never fails the question toggle.
- [ ] The admin preview renders the sheet variant from `kind=COMPLETION_EMAIL&userId=&sheetId=`.
- [ ] Tests 1–5 above pass.

## Blocked by

- [S1: Completion Email tracer bullet](./01-completion-email-course.md)
