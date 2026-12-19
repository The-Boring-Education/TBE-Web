# PRD: Lifecycle Emails: Day 1, 7, 14 and 30 Onboarding and Win-back

> **Status:** ready-for-agent once the "Decisions to confirm" on its PR are settled · **Specs:** [docs/specs/lifecycle-emails](../specs/lifecycle-emails/README.md), one per slice plus the contract additions · **Builds on:** [PRD: Learner Emails](./learner-emails.md) and its [contracts](../specs/learner-emails/00-contracts.md) · **Glossary:** [CONTEXT.md](../../CONTEXT.md): **Lifecycle Email**, **Onboarding Sequence**, **Win-back Sequence** · **Decision record:** [ADR 0004](../adr/0004-learner-emails-delivery-ledger.md) (unchanged)

## Problem Statement

Most people who sign up to TBE never do a single Learning Action. They land, look around, and leave, and TBE never speaks to them again. Learners who did learn and then stopped fare no better: the Daily Nudge reminds them for 7 days, then goes quiet for good. After that, TBE has no way to bring either group back.

The Learner Emails PRD deliberately left this out ("Winning back dormant learners"). Its foundation (the Email Catalog, the Delivery Ledger, Email Preferences, the recipient guard and the daily Scheduled Run) now makes a new kind cheap to add. The Notion task asks for exactly that: emails on Day 1, 7, 14 and 30 that bring people back to the app, and an onboarding setup that helps them pick something to learn.

## Solution

One new kind of **Learner Email**, the **Lifecycle Email**, a Scheduled Email sent at 19:00 IST in two sequences:

- **Onboarding Sequence.** For learners who signed up but have never done a Learning Action. On Day 1, 7, 14 and 30 after the IST day they signed up, they get an email that helps them pick a first course or interview sheet. If they already enrolled in something they haven't started, it offers that; otherwise it links to explore courses and sheets. The sequence stops the day they first learn.
- **Win-back Sequence.** For learners who learned and then stopped. On Day 1, 7, 14 and 30 after the last IST day they learned, they get an email bringing them back: to their **Next Step** if they have one, otherwise to explore. The sequence stops the day they learn again, and starts over from that new day if they stop again.

The Daily Nudge already covers learners who learned in the previous 7 days and have a Next Step, so Win-back Day 1 and Day 7 skip them: they get the nudge instead. Win-back Day 1 and Day 7 therefore only reach learners who stopped with nothing in progress, for example after finishing everything they started.

Learners control Lifecycle Emails with their own **Email Preference** on the profile and the one-click unsubscribe link, like every other Learner Email. Admins get a **Lifecycle Emails** Site Setting, off by default, an admin preview, and dry runs to measure volume before switching on.

## User Stories

### Onboarding Sequence

1. As a learner who signed up yesterday but didn't start anything, I want an email that helps me pick a first course or interview sheet, so that getting started takes one click.
2. As a learner who enrolled in a course but never opened a chapter, I want the email to offer that course, so that I start what I already chose.
3. As a learner who hasn't picked anything, I want links to explore courses and interview sheets, so that I can choose.
4. As a learner who still hasn't started a week, two weeks and a month after signing up, I want one more email at each of those points, so that TBE reminds me without nagging.
5. As a learner who started learning, I want the onboarding emails to stop, so that I'm not told to start something I've started.
6. As a learner, I want at most four onboarding emails ever, so that they never turn into spam.

### Win-back Sequence

7. As a learner who stopped learning, I want an email 14 and 30 days after my last learning day that takes me straight back to my Next Step, so that coming back takes one click.
8. As a learner who stopped with nothing in progress, I want an email the day after and a week after my last learning day pointing me at something new, so that finishing something isn't where my learning ends.
9. As a learner who has something in progress and stopped yesterday, I want only the Daily Nudge, not a second email about the same thing, so that TBE doesn't repeat itself.
10. As a learner, I want the win-back email to say how long it's been, so that it feels personal rather than random.
11. As a learner who came back and then stopped again, I want the sequence to start again from my new last day, so that the emails always match what I actually did.
12. As a learner who hasn't learned for more than 30 days, I want the emails to stop, so that TBE respects my choice.

### Learner control

13. As a learner, I want a toggle for these emails on my profile, next to my other email preferences, so that I can turn them off.
14. As a learner, I want a one-click unsubscribe link in each of these emails, and "unsubscribe from all" to cover them too, so that opting out is effortless.
15. As a learner, I want never to get two Scheduled Emails on one day, so that a lifecycle email never stacks on top of a nudge or community invite.

### Admin and operations

16. As an admin, I want Lifecycle Emails off by default and switchable per environment from Site Settings, so that they ship dark.
17. As an admin, I want a dry run that reports how many learners each sequence would reach, so that I can check volume before switching on.
18. As an admin, I want to preview any step of either sequence for a learner without sending it, so that I can review the copy.
19. As an admin, I want the run report to show sends, skips with reasons, and failures, so that I can see what happened.
20. As an admin, I want Lifecycle Emails to run in the existing daily workflow after the Daily Nudge, so that there's nothing new to schedule or watch.

### Developers

21. As a developer, I want Lifecycle Emails added as one catalog entry, one template, one audience and one run job, so that they follow the Learner Emails foundation exactly.
22. As a developer, I want both audiences read from index-backed queries on exact IST days, so that the run stays fast as the learner base grows.

## Implementation Decisions

### The kind

- New kind `LIFECYCLE_EMAIL` in the Email Catalog. Its cadence is `SCHEDULED`, its Email Preference is `lifecycleEmails` and its Site Setting is `lifecycleEmails`, which defaults to **off**.
- One kind serves both sequences. The context carries `track` (`ONBOARDING` | `WIN_BACK`) and `step` (`1` | `7` | `14` | `30`), and the template picks its copy from them.
- Delivery key: `LIFECYCLE_EMAIL:<userId>:<track>:<step>:<anchor IST day>`. The anchor is the signup day for Onboarding and the last learning day for Win-back. Each step is therefore sent at most once per anchor, and a new lapse gives Win-back a new anchor, so it starts over.
- `scheduledDay` is set, so the existing unique `{ userId, scheduledDay }` index keeps the one-Scheduled-Email-per-IST-day rule. Ledger rows expire after 180 days, like the other Scheduled Emails.
- The learner-facing name is **Start and come-back emails** (profile toggle and footer); "Lifecycle Emails" is the admin and code name.

### Step days

- "Day N" of a sequence is the IST `DAILY` Period key exactly N days after the anchor day. Day 1 is the day after signup, or after the last learning day.
- A step is sent only on its exact day. A missed day (the workflow didn't run, the switch was off, or another Scheduled Email took the day) is **not** sent later.
- "Learned on day D" keeps its Learner Emails meaning: a `DAILY` Period Score above 0 for D.

### Onboarding audience, on IST day D, for step N

1. Learners whose `createdAt` falls inside IST day D-N. This needs a new `{ createdAt: 1 }` index on users.
2. Minus learners with a `DAILY` Period Score above 0 on any key from D-N to D. Nobody can have learned before they signed up, so this is "never learned", read through the existing `{ type, periodKey, userId }` index rather than by scanning a learner's whole history.
3. **Suggestion** (one cheap read, reusing the Next Step loaders): the learner's most recently updated course enrollment of a **PUBLISHED** course, or interview-sheet progress, with nothing finished. If there is one, the main button is "Start {item}" and links to its first chapter or question. Otherwise the main button goes to explore courses, with a second link to explore interview sheets.

### Win-back audience, on IST day D, for step N

1. Learners with a `DAILY` Period Score above 0 for D-N, read through the existing `{ type, periodKey, score }` index.
2. Minus learners with one above 0 on any key from D-N+1 to D. They learned since, so D-N is no longer their last learning day.
3. Resolve each learner's Next Step with the Daily Nudge's helper.
4. **Steps 1 and 7 only:** skip learners who have a Next Step, counted as `skipped.DAILY_NUDGE_AUDIENCE`. On Day 1 and Day 7 they're in the Daily Nudge's audience (it covers D-7 to D-1), and Day 7 is the nudge's last day for them. The skip is unconditional: it doesn't depend on whether the nudge actually went out, so the two kinds never compete for the same learner.
5. The main button goes to the Next Step ("Continue: {stepTitle}") when there is one, otherwise to explore courses with a second link to explore interview sheets.

### Scheduled Run

- A new job `LIFECYCLE_EMAIL` on the existing `POST /api/v1/learner-emails/run`, with the same auth, pacing, `maxSends`, dry run and switched-off behaviour as `DAILY_NUDGE`.
- One call walks eight sub-audiences in a fixed order: Onboarding steps 1, 7, 14 and 30, then Win-back steps 1, 7, 14 and 30, each in ascending learner id. The cursor records the sub-audience and the last learner id, as `<track>:<step>:<userId>`. A learner can be in only one sub-audience on a given day, so a cursor never skips or repeats anyone.
- The daily workflow (19:00 IST) runs `RETRY_FAILED`, then `DAILY_NUDGE`, then `LIFECYCLE_EMAIL`, so the nudge claims the day first. The Sunday Community Invite runs at 11:00 IST and also takes the day first.
- The default per-run cap is 1000 sends, as for the other jobs.

### Preferences, links and Site Settings

- Learner records gain `emailPreferences.lifecycleEmails`. As with the others, a missing value counts as on, and it's never backfilled.
- The Email preferences endpoint and the profile section gain a fifth toggle, `lifecycleEmails`.
- The signed-link scopes gain `lifecycleEmails`, and the `all` scope turns it off too.
- The admin preview accepts `kind=LIFECYCLE_EMAIL&userId=&track=&step=` and renders that step for the learner with their real suggestion or Next Step, whether or not they're in today's audience.

### Templates

- Same base layout, escaping, greeting and footer as the other Learner Emails. Footer reason: "you signed up to TBE" (Onboarding) or "you've learned on TBE before" (Win-back).
- Subjects, for review in the rollout slice:

| Email                                    | Subject                                              |
| ---------------------------------------- | ---------------------------------------------------- |
| Onboarding, Day 1                        | `{firstName}, pick your first thing to learn on TBE` |
| Onboarding, Day 7                        | `Still deciding? Here's where TBE learners start`    |
| Onboarding, Day 14                       | `{firstName}, 20 minutes is all it takes to start`   |
| Onboarding, Day 30                       | `Your TBE account is ready when you are`             |
| Win-back with a Next Step (Day 14 or 30) | `{firstName}, {item} is waiting for you`             |
| Win-back without a Next Step (any step)  | `{firstName}, ready for what's next?`                |

- Win-back bodies say "It's been {N} days since you last learned on TBE". Onboarding bodies don't count days.

## Testing Decisions

- **What makes a good test here** is the same as in Learner Emails: assert what a learner or admin would notice, through the public interface (the run job, the Sender and the preview), with only the email client faked and the clock injected.
- **Integration tests (in-memory MongoDB):**
  - Onboarding: signing up on D-1, D-7, D-14 or D-30 puts a never-learned learner in; D-2 or D-31 doesn't; any Learning Action since signup takes them out; the suggestion is an unstarted enrollment of a published course or sheet, otherwise explore.
  - Win-back: a last learning day of D-1, D-7, D-14 or D-30 puts a learner in; learning on any later day takes them out; Day 1 and Day 7 skip learners with a Next Step as `DAILY_NUDGE_AUDIENCE`; a new lapse sends the steps again under a new anchor.
  - Daily limit: a Daily Nudge or Community Invite already sent that day gives `DAILY_LIMIT`, and the step isn't sent the next day.
  - Run: the cursor resumes across sub-audiences without duplicates; `maxSends`, the time budget, dry runs and the switched-off short-circuit behave as for `DAILY_NUDGE`.
  - Preferences: `lifecycleEmails: false` skips as `UNSUBSCRIBED`, and the `all` unsubscribe turns it off.
- **Unit tests:** the template for each track and step (escaping, main button and link, footer and reason) and the `lifecycleEmails` signed-link scope. Prior art: the Learner Emails template and link unit tests.
- **No E2E**, as for Learner Emails. The profile toggle is checked by hand in the rollout slice.

## Out of Scope

- An in-app onboarding walkthrough (pick a task, guided first steps). See Further Notes.
- Steps other than Day 1, 7, 14 and 30, or sequences per app (DSA Yatra, Prep Yatra, On-Campus).
- Recommending content by interest, popularity or role. The Onboarding suggestion is only what the learner already enrolled in.
- Back-filling steps missed while the switch was off, or for learners who signed up or stopped before launch beyond the current Day 30 window.
- Using the unused reactivation template. It quotes solved counts and streaks that don't match these sequences. Removing it is a follow-up cleanup.
- Other channels (push, WhatsApp messages, in-app), A/B testing and send-time optimisation.

## Further Notes

- **Further PRDs from the same Notion task.** "Improvise Onboarding Experience" (an in-app walkthrough that helps a new learner pick a task) and "Bring Activation moment faster" (getting a new learner to their first Learning Action sooner) are separate PRDs. They change what learners see in the apps, while this PRD only adds emails. Each Onboarding email's main button can later point at that walkthrough instead of explore.
- **Sunday collisions.** The Community Invite (Sunday 11:00 IST) also targets recent signups and takes the day first, so a lifecycle step that falls on a Sunday is skipped as `DAILY_LIMIT` for a learner who gets the invite. For someone who signed up on a Sunday, that's Onboarding Day 7 and Day 14. This is accepted for v1 and listed among the PR's decisions to confirm, together with the alternative: sending a step skipped for `DAILY_LIMIT` on the next day instead.
- **Rollout (HITL slice):** after Learner Emails is live on Prod, review every step through the admin preview, dry-run `LIFECYCLE_EMAIL` on Prod to record volume, set its cap against the provider quota, then switch it on.
- **PR stacking:** this spec PR targets `feat/learner-emails` (#1429) because it extends those contracts, and is retargeted to `development` once #1429 merges. The slices are built after Learner Emails S3 and S4 have merged.
- **Deliverability:** the Onboarding Sequence emails people who never engaged, who are the most likely to mark email as spam. Sends are capped per run and the sequence stops at four emails; watch complaints closely in the rollout.
