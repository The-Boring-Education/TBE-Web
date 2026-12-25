# S3: Email preferences on the profile

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 25, 29, 31

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

Learners can see and change every Email Preference in one place. The shared profile page, which every app uses, gets an **Email preferences** section with four toggles. Each one updates immediately and rolls back if saving fails. A new authenticated endpoint reads and updates all four preferences ([§11, Email preferences](./00-contracts.md#email-preferences-s3)), mapping `leaderboardEmails` onto the existing leaderboard email field.

### The section

Show it right after the Leaderboard block. Match that block's look, including the light and dark themes.

| Toggle             | Preference key      | One-line description                                                               |
| ------------------ | ------------------- | ---------------------------------------------------------------------------------- |
| Completion Emails  | `completionEmails`  | A note when you finish a course or interview sheet.                                |
| Daily Nudges       | `dailyNudges`       | An evening reminder with your next step, only on days you haven't learned yet.     |
| Community Invites  | `communityInvites`  | An invite to the TBE WhatsApp community, at most 4.                                |
| Leaderboard emails | `leaderboardEmails` | A short note when you finish in the top of a daily, weekly or monthly leaderboard. |

- **Remove** the "Leaderboard emails" toggle from the Leaderboard block. That block keeps only "Show me on leaderboards". The existing leaderboard-preferences endpoint stays exactly as it is.
- Data fetching follows the repo rules:
  - use the shared TanStack Query wrapper;
  - make the query key an array;
  - use the standard cache time the leaderboard preferences use;
  - update optimistically and roll back on error;
  - take the endpoint path from the shared route constants;
  - put the response type in the shared types package.
- Render nothing while the preferences are loading or unavailable, the same as the Leaderboard block.

### Tests

None are automated. By product-owner decision, this section and the endpoint are checked by hand in [S7](./07-rollout.md).

## Acceptance criteria

- [ ] `GET /api/v1/user/email-preferences` returns the four booleans for the learner in the token. Missing values read as on. Requests without a token get 401.
- [ ] `PATCH` accepts any non-empty subset of the four booleans and returns the updated set. It ignores any learner id the client sends. Non-boolean values and unknown keys get 400, and other methods get 405.
- [ ] `leaderboardEmails` reads and writes the existing leaderboard email field. The leaderboard-preferences endpoint still behaves exactly as before.
- [ ] The profile shows the Email preferences section with the four toggles above in light and dark themes. A flipped toggle updates immediately and stays changed after a reload. A failed save rolls back.
- [ ] The Leaderboard block no longer shows a "Leaderboard emails" toggle.
- [ ] A preference turned off here stops the next email of that kind, because the S1 Sender reads it at send time.

## Blocked by

- [S1: Completion Email tracer bullet](./01-completion-email-course.md)
