# L3: Rollout on Dev and Prod

**Type:** HITL · **Label:** ready-for-human · **Status:** todo · **User stories:** 13, 14, 16–19, plus a hand check of the rest

## Parent

[PRD: Lifecycle Emails](../../prd/lifecycle-emails.md). Contract additions: [00-contracts.md](./00-contracts.md). Index: [README](./README.md).

## What to build

Turn Lifecycle Emails on safely, after Learner Emails is already live. Nothing here is code. It's the checklist that gets L1 and L2 live.

### 1. Review on Dev

- Switch on **Lifecycle Emails** in Dev Admin → Site Settings.
- Preview all eight steps through the admin preview, for a never-learned learner, a learner with a Next Step and a learner without one, e.g.

  ```bash
  curl -s -H "x-admin-secret: $ADMIN_SECRET" \
    "$API/api/v1/admin/learner-emails/preview?kind=LIFECYCLE_EMAIL&userId=<id>&track=WIN_BACK&step=14" \
    | jq -r .data.html > winback.html && open winback.html
  ```

- Check copy, subjects and links in Gmail on the web, Gmail on Android or iOS, and Outlook.
- Run `LIFECYCLE_EMAIL` through `workflow_dispatch` against Dev with allowlisted accounts, then click the "start and come-back emails" unsubscribe link and check the profile toggle at desktop (1440×900) and mobile (390×844) sizes.

### 2. Measure Prod before switching on

- Run the daily workflow with `dryRun: true` on Prod for a few days. Record `bySubAudience` counts in the PR; the Onboarding counts are the ones most likely to be large.
- Set `LIFECYCLE_EMAIL`'s `maxSends` against the provider quota, leaving room for account emails and the other Learner Emails.

### 3. Switch on Prod

- Switch on with a low `maxSends` and raise it over a week. Watch bounces and spam complaints closely: the Onboarding Sequence reaches people who never engaged.

**Rollback:** turn the Lifecycle Emails Site Setting off; it takes effect within minutes. Nothing needs to be redeployed.

## Acceptance criteria

- [ ] Every Onboarding and Win-back step has been reviewed through the admin preview in the listed clients.
- [ ] The unsubscribe link and profile toggle have been tested end to end on Dev.
- [ ] Prod dry-run counts per sub-audience are recorded, and the cap is set from the quota.
- [ ] Prod has been switched on, with run reports, bounces and complaints watched for the first week.

## Blocked by

- [L1](./01-onboarding-sequence.md), [L2](./02-win-back-sequence.md)
- [Learner Emails S7: Rollout](../learner-emails/07-rollout.md), so Learner Emails is live on Prod first.
