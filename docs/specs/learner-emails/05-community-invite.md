# S5: Community Invite and Community Joined

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 19–24, 42

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

Every Sunday at 11:00 IST, a workflow runs the `COMMUNITY_INVITE` job, and each eligible learner gets one Community Invite. Its Join button goes through a TBE endpoint that records **Community Joined** on the first valid click, then redirects to the WhatsApp community. Each confirmed send increments the learner's invite count, so invites stop after 4. This slice reuses S4's run endpoint, daily limit and workflow pattern. It adds:

- the `communityInvites` Site Setting ([§1](./00-contracts.md#1-names));
- the learner `community` fields ([§2](./00-contracts.md#2-learner-record-fields));
- the `community-join` signed-link scope ([§7](./00-contracts.md#7-signed-links));
- the `COMMUNITY_INVITE` catalog entry, with `onSent` incrementing `invitesSent` and setting `lastInvitedAt` ([§8](./00-contracts.md#8-email-catalog));
- the Community Join endpoint ([§11](./00-contracts.md#community-join-s5));
- the `COMMUNITY_INVITE` run job;
- the weekly workflow ([§12](./00-contracts.md#12-scheduling));
- the template and the preview kind.

### Audience, worked out on every call

A learner is eligible when **all** of these are true:

- They signed up in the last 90 days, **or** had a Daily Period Score above 0 on any of the last 90 IST days, today included.
- `community.joinedAt` isn't set.
- `community.invitesSent` is below 4. A missing value counts as 0.
- `emailPreferences.communityInvites` isn't `false`.

Order learners by id, ascending, use the cursor, and work in pages of 50. The context is `{ weekKey: <IST WEEKLY key>, inviteNumber: invitesSent + 1 }`. The delivery key is `COMMUNITY_INVITE:<user>:<weekKey>`, and `scheduledDay` is today, so the invite shares the daily limit with the Daily Nudge.

### Template

- **Subject:** `Come learn with us on WhatsApp 👋`.
- **Body:** a short, honest pitch for the community, with no made-up member counts.
- **Main button:** "Join the TBE community", using the Community Join link.
- **Footer:** as in [§9](./00-contracts.md#9-templates).

### Workflow

- Runs on Sundays at `30 5 * * 0`.
- Loops, takes dispatch inputs, and uses the same config and limits as the daily workflow ([§12](./00-contracts.md#12-scheduling)).

### Tests to write

Integration (in-memory MongoDB, email client faked, clock injected):

1. **Audience:**
   - a learner who signed up 10 days ago is in;
   - a learner who signed up 2 years ago but learned 30 days ago is in;
   - a learner who signed up 2 years ago and last learned 120 days ago is out;
   - joined learners are out;
   - learners with 4 invites are out;
   - unsubscribed learners are out.
2. Only a `SENT` outcome increments `invitesSent` and sets `lastInvitedAt`. Failed, skipped and dry-run outcomes don't.
3. A second run in the same IST week returns `ALREADY_SENT`.
4. A learner who got the Sunday invite gets `DAILY_LIMIT` for that day's Daily Nudge.
5. After Community Joined is recorded, through the same query the Join endpoint uses, the learner leaves the audience. Recording it again doesn't change the first `joinedAt`.

Unit:

6. The `community-join` token round-trips. An unsubscribe token doesn't work as a join token, and a join token doesn't work for unsubscribing.
7. Invite template: names are escaped, and the email has the Join link and the footer.

## Acceptance criteria

- [ ] A **Community Invites** Site Setting exists and defaults to off.
- [ ] The audience follows the rules above: last 90 days, not joined, fewer than 4 invites, preference on. Long-inactive learners are excluded.
- [ ] A confirmed send increments the invite count and sets the last-invited time. Any other outcome doesn't.
- [ ] A learner never gets two invites in the same IST week, or more than 4 in total.
- [ ] A learner who gets the Sunday invite gets no Daily Nudge that day.
- [ ] The Join link with a valid token sets Community Joined once and redirects (302) to the WhatsApp community. With an invalid or missing token it still redirects and records nothing. Joined learners get no more invites.
- [ ] `POST /api/v1/learner-emails/run` accepts `job: "COMMUNITY_INVITE"`, with the same cursor, cap, dry-run and switched-off behaviour as S4.
- [ ] The weekly workflow runs on Sundays at 05:30 UTC, with the same loop and inputs.
- [ ] The admin preview renders a Community Invite.
- [ ] Tests 1–7 above pass.

## Blocked by

- [S4: Daily Nudge](./04-daily-nudge.md)
