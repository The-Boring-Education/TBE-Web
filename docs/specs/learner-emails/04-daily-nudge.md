# S4: Daily Nudge

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 10–18, 35, 36, 38, 40, 42, 43, 47–49

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

Every day at 19:00 IST, a GitHub Actions workflow drives the new Scheduled Run endpoint through the Daily Nudge audience in resumable batches. Each eligible learner gets one Daily Nudge pointing at their **Next Step**, with progress ("7 of 12 steps") and "you learned on N of the last 7 days".

This is the first Scheduled Email, so this slice also adds the shared scheduled machinery that S5 and S6 reuse:

- the `dailyNudges` Site Setting ([§1](./00-contracts.md#1-names));
- the `{ userId, scheduledDay }` unique index and its `DAILY_LIMIT` outcome ([§3](./00-contracts.md#3-delivery-ledger));
- the failure handling for Scheduled Emails: release on rejection, keep on timeout ([§3](./00-contracts.md#3-delivery-ledger));
- the `DAILY_NUDGE` catalog entry with its context ([§8](./00-contracts.md#8-email-catalog));
- the Scheduled Run endpoint, with only the `DAILY_NUDGE` job for now ([§11](./00-contracts.md#scheduled-run-s4-s5-adds-community_invite-s6-adds-retry_failed));
- the daily workflow ([§12](./00-contracts.md#12-scheduling));
- the nudge template ([§9](./00-contracts.md#9-templates));
- the `DAILY_NUDGE` admin preview ([§11](./00-contracts.md#admin-preview-s1-s2-s4-and-s5-add-kinds)).

### Audience, worked out on every call

1. `today` is the IST `DAILY` Period key at `now`. `window` is the 7 `DAILY` keys before it ([§10](./00-contracts.md#10-urls-and-time-keys)).
2. Count, per learner, the days in `window` with a Daily Period Score above 0. Use an index-backed read on Period Scores and don't scan Point Events. Learners with a count of 0 aren't in the audience.
3. Drop learners whose Daily Period Score for `today` is above 0. They've already learned today.
4. Order the rest by learner id, ascending. Skip ids up to and including `cursor`, and work in pages of 50.
5. For each page, load the learners' email and preferences, then resolve each learner's Next Step (below). Learners without one are counted as `skipped.NO_NEXT_STEP`. Everyone else goes to the Sender with `{ dayKey: today, daysLearned, nextStep }` and the page's pre-read Site Settings.

### Next Step, for one learner

- **Candidates:**
  - the learner's course enrollments with at least one finished Course Step, for courses that are **PUBLISHED**;
  - the learner's interview-sheet progress with at least one finished question.
- **Step:** walk the course's **required** Course Steps, or the sheet's questions, **in the item's current content order**. The first one the learner hasn't finished is that candidate's step. A Mini Project counts as finished once it has a Project Submission, and optional steps are never a Next Step. If there isn't an unfinished step, the item is finished, so drop it, even if a stored "completed" flag disagrees. Use the same progress rules as the course-progress service (`getCourseProgress` / `stepDone`).
- **Locked Steps:** if a course's step is a **Locked Step** for the learner (a Paid Course they don't have Full Access to), drop that candidate. A nudge never sends a learner to a paywall. Use the same access rules as the learn page.
- **Most recent progress:** pick the candidate with the latest update time among the learner's finished Course Steps or questions in that item. If those per-step times are missing (legacy records), use the enrollment record's update time.
- **Result:** build the deep link ([§10](./00-contracts.md#10-urls-and-time-keys)) and `done` / `total` from the item's current content: required Course Steps for a course, questions for a sheet.

### Template

- **Subject:** `{firstName}, your next step in {item} is waiting`.
- **Body:**
  - "You learned on N of the last 7 days". Don't quote the product's separate visit streak.
  - the item name;
  - "x of y steps" or "x of y questions" done.
- **Main button:** "Continue: {stepTitle}", linking to the Next Step.
- **Footer:** as in [§9](./00-contracts.md#9-templates).

### Workflow

- Runs daily at `30 13 * * *`.
- Calls the `DAILY_NUDGE` job in a loop while `done` is `false`, passing the cursor and the remaining `maxSends`, with at most 100 calls.
- Manual dispatch takes `dryRun` and `maxSends` inputs.
- Uses `vars.API_URL` (falling back to `vars.LEADERBOARD_API_URL`) and `secrets.ADMIN_SECRET`, and fails clearly if either is missing.
- Uses curl with `--retry 3`, prints every response, and has a 30-minute job timeout.

### Tests to write

Integration (in-memory MongoDB, email client faked, clock injected):

1. **Audience:**
   - a Daily Period Score above 0 on D-1, or on D-7, puts a learner in;
   - one only on D-8 doesn't;
   - one above 0 today takes them out;
   - scores of 0 or below don't count.
2. `daysLearned` counts distinct days in the window.
3. **Next Step:**
   - it's the first unfinished required Course Step in the **course's** order, not the enrollment's array order;
   - optional steps are skipped. A required Mini Project with a Project Submission counts as finished, and one without a submission is the Next Step;
   - a Paid Course whose Next Step is a Locked Step for the learner is skipped. With Full Access, the same course is a candidate;
   - between a course and a sheet, the one with the most recent progress wins;
   - finished items, unstarted enrollments and unpublished courses are skipped;
   - with no candidate, the learner counts as `NO_NEXT_STEP`.
4. **Links:** the course step link is `/shiksha/<slug>/learn?chapterId=<stepId>`, for Chapters and Mini Projects alike. The question link is `/interview-prep/<slug>?question=<slug>`, built with the shared helper.
5. **Daily limit:**
   - a second `DAILY_NUDGE` on the same IST day returns `ALREADY_SENT`;
   - a pre-existing Scheduled Email row on that day for another kind gives `DAILY_LIMIT`.
6. **Run:**
   - a resumed cursor finishes the audience with no duplicates;
   - an exhausted time budget returns `done: false` and a cursor;
   - `maxSends` is respected;
   - a dry run writes nothing, works with the switch off, and reports `ALREADY_SENT` and `DAILY_LIMIT` read-only;
   - a real run with the switch off returns `switchedOff: true, done: true`.
7. **Failures:**
   - a rejected nudge releases its claim, so a re-run sends it;
   - a timed-out nudge stays `FAILED` / `TIMEOUT`, and a re-run skips it as `ALREADY_SENT`.

Unit:

8. Nudge template: names and titles are escaped, the email has the Next Step link and the "N of the last 7 days" copy, and the footer is present.

## Acceptance criteria

- [ ] A **Daily Nudges** Site Setting exists and defaults to off.
- [ ] `POST /api/v1/learner-emails/run` with `job: "DAILY_NUDGE"` follows [§11](./00-contracts.md#scheduled-run-s4-s5-adds-community_invite-s6-adds-retry_failed): admin JWT or `x-admin-secret` only, the response shape, and the 400/401/403/405 cases. Jobs that haven't shipped yet get 400.
- [ ] The audience is exactly the learners with a Daily Period Score above 0 on one of the previous 7 IST days, none above 0 today, and a Next Step. It excludes learners who learned today, last learned 8 or more days ago, haven't started anything, or have finished everything.
- [ ] The Next Step and its link match the rules above, including content order, required steps only, skipping Locked Steps, most recent progress, and skipping unpublished courses.
- [ ] A learner gets at most one Daily Nudge per IST day, even across re-runs and overlapping runs, and none on a day they already got another Scheduled Email.
- [ ] Calls respect the time budget, the cursor, `maxSends` and the default per-run cap of 1000. Resuming never duplicates.
- [ ] Dry runs write and send nothing and work while the switch is off. Real runs with the switch off do nothing.
- [ ] A rejected nudge releases its claim, and a timed-out nudge is never retried.
- [ ] The daily workflow runs at 13:30 UTC, loops until `done` with a hard limit, and accepts `dryRun` and `maxSends` for manual runs.
- [ ] The admin preview renders a learner's Daily Nudge, or returns 422 when they have no Next Step.
- [ ] Tests 1–8 above pass.

## Blocked by

- [S1: Completion Email tracer bullet](./01-completion-email-course.md)
