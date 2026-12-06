# S6: Retry rejected Completion Emails

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 41

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

A `RETRY_FAILED` job on the Scheduled Run endpoint ([§11](./00-contracts.md#scheduled-run-s4-s5-adds-community_invite-s6-adds-retry_failed)) gives Triggered Emails that the email service clearly rejected a second chance. Today that means Completion Emails. A short provider outage then doesn't cost a learner their celebration, and at-most-once delivery still holds ([ADR 0004](../../adr/0004-learner-emails-delivery-ledger.md)). The daily workflow runs it before the Daily Nudge ([§12](./00-contracts.md#12-scheduling)).

### Which rows are retried

A ledger row is retried only when all of these are true:

- `status` is `FAILED`;
- `kind` is a Triggered kind;
- `failure.reason` is `REJECTED` or `ERROR`, never `TIMEOUT`;
- `createdAt` is within the last 24 hours;
- `attempts` is below 3.

Rows are processed in ascending id order. The run's cursor is the last row id.

### How each row is retried

1. Run the Sender's read-only checks again at retry time: Site Setting, learner email, Email Preference and recipient guard. If one fails, count it under that skip reason and leave the row unchanged.
2. **Re-claim atomically.** Move the row from `FAILED` to `CLAIMED` and increment `attempts`, but only if it is still `FAILED` with fewer than 3 attempts. If another run got there first, count it as `ALREADY_SENT`.
3. Render from the stored `context` and send.
4. On success, mark the row `SENT`. On failure, mark it `FAILED` with the new reason. A timeout therefore ends the retries.
5. In a dry run, report what would be retried without re-claiming anything.

The Sender exposes this as a retry path that re-claims an existing row instead of inserting one. Every other rule is shared with the normal path.

### Tests to write

Integration (in-memory MongoDB, email client faked, clock injected):

1. A row rejected 1 hour ago with 1 attempt is retried. On success it becomes `SENT` with 2 attempts. On another rejection it becomes `FAILED` with 2 attempts.
2. Rows that timed out, are older than 24 hours, have 3 attempts, or are already `SENT` are never sent.
3. Two concurrent retry runs send a row at most once.
4. If the Site Setting is off, the preference is off or the guard blocks the address at retry time, the row is skipped and left unchanged.
5. A dry run reports the rows it would retry and changes nothing.

## Acceptance criteria

- [ ] Rejected or errored Completion Emails from the last 24 hours with fewer than 3 attempts are retried. A successful retry marks the row `SENT`; a failed one increments its attempts and records the new reason.
- [ ] Timed-out rows, rows older than 24 hours, rows with 3 attempts and `SENT` rows are never resent.
- [ ] Concurrent retry runs never send the same row twice.
- [ ] Every retry checks the Site Setting, the Email Preference and the recipient guard again at retry time.
- [ ] `POST /api/v1/learner-emails/run` accepts `job: "RETRY_FAILED"` with cursor, cap and dry-run support. The daily workflow calls it before `DAILY_NUDGE`.
- [ ] Tests 1–5 above pass.

## Blocked by

- [S1: Completion Email tracer bullet](./01-completion-email-course.md)
- [S4: Daily Nudge](./04-daily-nudge.md)
