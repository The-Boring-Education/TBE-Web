# S7: Rollout on Dev and Prod

**Type:** HITL · **Label:** ready-for-human · **Status:** todo · **User stories:** 33, 35–37, 39, plus a hand check of the rest

## Parent

[PRD: Learner Emails](../../prd/learner-emails.md). Contracts: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

Turn Learner Emails on safely. A person configures each environment, reviews every email, measures volume, then switches the kinds on one at a time while watching the results. Nothing here is code. It's the checklist that gets S1–S6 live.

### 1. Configure

- **API env vars on Vercel:**
  - `LEARNER_EMAIL_RECIPIENTS`: the team's addresses on Preview and Development, and `*` on Production ([§6](./00-contracts.md#6-recipient-guard)).
  - Confirm `EMAIL_SERVICE_URL`, `EMAIL_API_KEY`, `FROM_EMAIL`, `NEXT_PUBLIC_PLATFORM_URL` and `NEXT_PUBLIC_API_URL` are set in each environment.
- **GitHub Actions:** `vars.API_URL`, or the existing `vars.LEADERBOARD_API_URL`, and `secrets.ADMIN_SECRET` ([§12](./00-contracts.md#12-scheduling)).
- **Provider quota:** get the email provider's real daily quota (Chitthi → Brevo/SendGrid) and write it into the PR.

### 2. Review on Dev

- Switch on all three kinds in Dev Admin → Site Settings.
- Preview each email through the admin preview ([§11](./00-contracts.md#admin-preview-s1-s2-s4-and-s5-add-kinds)), e.g.

  ```bash
  curl -s -H "x-admin-secret: $ADMIN_SECRET" \
    "$API/api/v1/admin/learner-emails/preview?kind=DAILY_NUDGE&userId=<id>" \
    | jq -r .data.html > nudge.html && open nudge.html
  ```

- Check the copy, subject, personalisation and every link in Gmail on the web, Gmail on Android or iOS, and Outlook.
- Send real emails with allowlisted accounts:
  - finish a course and a sheet;
  - run `DAILY_NUDGE` and `COMMUNITY_INVITE` through `workflow_dispatch` against Dev;
  - click unsubscribe (both one kind and all) and Join.
- Check the Email preferences section on the profile by hand at desktop (1440×900) and mobile (390×844) sizes, in a light app and a dark app.

### 3. Measure Prod before switching on

- Run `workflow_dispatch` with `dryRun: true` for `DAILY_NUDGE` and `COMMUNITY_INVITE` on Prod. Record the would-send counts in the PR.
- Set each job's `maxSends` against the provider quota, leaving room for account emails.

### 4. Switch on Prod, one kind at a time

1. **Completion Emails.** Watch failures, bounces and complaints for 3 days.
2. **Community Invites.** Watch one Sunday run.
3. **Daily Nudges.** Start with a low `maxSends` and raise it over a week.

**Rollback:** turn the kind's Site Setting off; it takes effect within minutes. Disable the workflow if needed. Nothing needs to be redeployed.

## Acceptance criteria

- [ ] The env vars and GitHub variables/secrets are set as above, and the provider's quota is recorded.
- [ ] Every email has been reviewed through the admin preview in the listed clients: course Completion Email, sheet Completion Email, Daily Nudge and Community Invite.
- [ ] Unsubscribe (one kind and all) and Join links have been tested end to end on Dev.
- [ ] The Email preferences section has been checked by hand on desktop and mobile, in light and dark themes.
- [ ] Prod dry-run counts are recorded and per-run caps are set from the quota.
- [ ] Prod has been switched on in order (Completion Emails, then Community Invites, then Daily Nudges), with run reports, bounces and complaints watched between each step.

## Blocked by

- [S1](./01-completion-email-course.md), [S2](./02-completion-email-sheets.md), [S3](./03-email-preferences.md), [S4](./04-daily-nudge.md), [S5](./05-community-invite.md), [S6](./06-retry-rejected-completion-emails.md)
- #1427 and #1429 merged, and every slice PR merged and deployed to the target environment.
