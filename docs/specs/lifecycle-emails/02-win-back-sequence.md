# L2: Win-back Sequence

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 7–12, 15, 22

## Parent

[PRD: Lifecycle Emails](../../prd/lifecycle-emails.md). Contract additions: [00-contracts.md](./00-contracts.md). Base contracts: [Learner Emails](../learner-emails/00-contracts.md). Index: [README](./README.md).

## What to build

Every evening, learners whose last learning day was 1, 7, 14 or 30 IST days ago get one Win-back email. It takes them to their Next Step when they have one, otherwise to explore. Learners who have a Next Step get the Daily Nudge on Day 1 and Day 7 instead, so the Win-back Sequence skips them on those two days.

This slice adds the four `WIN_BACK` sub-audiences to the `LIFECYCLE_EMAIL` job, the Win-back template, and `track=WIN_BACK` in the admin preview. The kind, setting, preference, links and workflow already exist from [L1](./01-onboarding-sequence.md).

### Win-back audience, for IST day D and step N

1. `D` is the IST `DAILY` key at `now`. `anchor` is the key N days before it.
2. Read learners with a `DAILY` Period Score above 0 for `anchor`, in ascending learner id after the cursor, in pages of 50, through the `{ type, periodKey, … }` indexes.
3. Drop learners with a `DAILY` Period Score above 0 on any key after `anchor` up to and including `D`. Their last learning day is later, so they belong to a later anchor or to none.
4. Resolve the page's Next Steps with the Daily Nudge's helper (`resolveNextSteps`).
5. **Steps 1 and 7:** learners with a Next Step are counted as `skipped.DAILY_NUDGE_AUDIENCE` and get nothing from this job. Always apply this skip, even when Daily Nudges are switched off or the learner turned them off.
6. Send through the Sender with `{ track: "WIN_BACK", step: N, anchorDay: anchor, dayKey: D, nextStep? }`.

### Tests to write

Integration (in-memory MongoDB, email client faked, clock injected):

1. **Audience:**
   - a last learning day of D-1, D-7, D-14 or D-30 puts a learner into that step;
   - learning on any later day, including today, takes them out;
   - a last learning day of D-2 or D-31 puts them in none;
   - a never-learned learner is never in Win-back, and a learner who has learned is never in Onboarding.
2. **Daily Nudge overlap:** on Day 1 and Day 7, a learner with a Next Step is skipped as `DAILY_NUDGE_AUDIENCE`, and one without a Next Step is sent the "ready for what's next?" email. On Day 14 and 30 a learner with a Next Step gets "Continue: {stepTitle}" with the Next Step link.
3. **New lapse:** a learner who got Day 1 and Day 7, learned again, then stopped gets Day 1 again under the new anchor (a new delivery key).
4. **Daily limit:** a Daily Nudge or Community Invite already sent today gives `DAILY_LIMIT`.
5. **Run:** a cursor moving from the last Onboarding step into the Win-back steps resumes with no duplicates, and dry runs report each Win-back sub-audience in `bySubAudience`.

Unit:

6. The Win-back template: escaped names, "It's been N days" copy, the Next Step button or the explore links, and the footer.

## Acceptance criteria

- [ ] The `LIFECYCLE_EMAIL` job walks the four Win-back sub-audiences after the Onboarding ones.
- [ ] The audience for step N is exactly the learners whose last learning day is IST day D-N. It's read through indexes only.
- [ ] On Day 1 and Day 7, learners with a Next Step are skipped as `DAILY_NUDGE_AUDIENCE`.
- [ ] Learning again stops the sequence, and stopping again starts it over from the new last learning day.
- [ ] The admin preview renders any Win-back step for any learner.
- [ ] Tests 1–6 above pass.

## Blocked by

- [L1: Onboarding Sequence](./01-onboarding-sequence.md)
