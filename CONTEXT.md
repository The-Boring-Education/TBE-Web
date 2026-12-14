# The Boring Education

How TBE rewards learners for learning, how that effort is ranked so learners stay motivated, how learners find what to learn across every TBE app, and how learners' real-world wins are celebrated so others get inspired.

## Language

### Points

**Point Event**:
A single, immutable record that a learner gained or lost points for an action at a moment in time. Reversals (e.g. un-completing a question) are their own negative Point Events, never deletions. Learning Action Point Events are only ever created by the server after it has verified the learning happened; learners' browsers can only claim Engagement Actions.
_Avoid_: Action (overloaded with UI actions), activity

**Lifetime Points**:
The running total of all Point Events a learner has ever had. Never resets; drives **Level**.
_Avoid_: Total score, XP

**Level**:
A named tier (Noob → Legend) derived solely from **Lifetime Points**.
_Avoid_: Rank (rank belongs to leaderboards)

**Learning Action**:
A Point Event type that represents genuine learning effort on a **Learning Item** — completing a chapter, project, sheet, question, DSA topic, quiz (incl. perfect score), video, webinar, or creating a prep log. Only Learning Actions count toward a **Period Score**.
_Avoid_: Activity

**Base Learning Action** / **Bonus Learning Action**:
A Base Learning Action is direct effort on one Learning Item (a question, chapter, quiz attempt, video, webinar, prep log). A Bonus Learning Action is awarded only as a consequence of Base ones (perfect quiz score, finishing a sheet, DSA topic, project or course). Only Base Learning Actions are subject to the **Pace Limit**.

**Pace Limit**:
At most one Base Learning Action per learner per 3 minutes counts toward Period Score. Actions beyond the limit still record progress and earn Lifetime Points, but add nothing to Period Score.
_Avoid_: Rate limit (that's an infrastructure term)

**Leaderboard Exclusion**:
An admin decision that removes a learner from all leaderboards, Champions and Period Close emails, and which the learner cannot override. Used for abuse.
_Avoid_: Ban

**Engagement Action**:
A Point Event type that rewards platform engagement rather than learning — enrolling, logging in, daily visits, streak bonuses, sharing, referring, profile completion, feedback, certificate download, community help, recruiter adds. Earns **Lifetime Points** only.
_Avoid_: Bonus

**Learning Item**:
The specific thing a Learning Action is about (a chapter, a question, a quiz…). A learner's **net** contribution from one Learning Item never exceeds its value: repeating it (a retake, a second click) changes nothing, and un-completing then re-completing it nets to one award. The same holds for Lifetime Points — they only move when the item flips between done and not done.
_Avoid_: Content, resource

### Leaderboards

**Period**:
A fixed calendar window — a day, a week or a month — over which learners are ranked. All Period boundaries are in IST (Asia/Kolkata) for every learner: days run midnight–midnight, weeks run Monday–Sunday, months run 1st–last day.
_Avoid_: Tab, timeframe

**Period Score**:
The net sum of a learner's **Learning Action** Point Events inside one **Period**, across all TBE apps. Displayed floored at 0; only learners with a Period Score above 0 are ranked.
_Avoid_: Weekly points, leaderboard points

**Leaderboard**:
The ranking of learners by **Period Score** for one **Period**. v1 has a single global leaderboard (all apps combined) per Period.
_Avoid_: Scoreboard

**Rank**:
A learner's position on a **Leaderboard** for a given Period, counted among **Visible Learners** only.
_Avoid_: Level

**Leaderboard Visibility**:
A learner's choice (on by default) to appear on leaderboards other people see. A learner who turns it off still earns Period Score and can see their own Rank privately, but is absent from everyone else's view; admins always see everyone.
_Avoid_: Privacy mode, anonymous

**Visible Learner**:
A learner with Leaderboard Visibility on. Shown by full name to logged-in viewers and as first name + last initial (e.g. "Priya S.") to logged-out viewers.

**Tie-break**:
When two learners have the same Period Score, whoever reached that score first ranks higher. Ranks are never shared.

**Period Close**:
The moment a Period ends (midnight IST). Closing freezes its **Champions** and notifies the top finishers by email: top 3 for a day, top 10 for a week or month. Only Visible Learners are ever Champions or notified.

**Champion**:
One of the top 3 Visible Learners of a closed Period. Weekly and Monthly Champions earn a **Champion Badge** shown on their dashboard; Daily Champions are recorded but not badged.
_Avoid_: Winner, topper

### Hall of Fame

**Hall of Fame**:
TBE's public page of approved **Success Stories**, so other learners get inspired, together with **Open Source Edu**. Anyone can read it, logged in or not.
_Avoid_: Wall of fame, wall of love

**Success Story**:
A real-world win a learner shares in their own words, such as a job, internship, hackathon win or open-source milestone: a title, the story, and an optional link. Any logged-in learner can share one; it shows their account name and photo.
_Avoid_: Achievement (names in-app unlocks such as level-up and streak achievements), testimonial (a hand-picked quote about TBE, not a win)

**Story Review**:
An admin's check of a **Success Story** before anyone else sees it. Every story waits as pending until an admin approves it (it goes on the Hall of Fame) or rejects it (it stays hidden). An admin can later take an approved story down by rejecting it.
_Avoid_: Verification (TBE judges plausibility; it never confirms employment)

**Open Source Edu**:
The Hall of Fame section that credits everyone building TBE in the open: every **Code Contributor**, and how to become one.
_Avoid_: Open source (on its own it means the practice, not this section)

**Code Contributor**:
A person whose work was merged into one of TBE's public GitHub repositories. Bots and AI-agent accounts are not Code Contributors.
_Avoid_: Contributor on its own (the Contributor Program uses it for its members)

### Site Search

**Site Search**:
The single search experience offered on every learner-facing page of every TBE app. It finds **Search Entries** from all apps, not only the app the learner is in.
_Avoid_: Global search, omnibox, command palette (that is one possible UI for it)

**Search Entry**:
One thing Site Search can return: a piece of content (course, project, interview sheet, quiz category, webinar, DSA visualizer, resource article), a Learning Item inside content (chapter, interview question, DSA question, aptitude topic, core subject), or a **Shortcut**. Only published, active content has Search Entries; premium content is findable by title but never exposes its premium body.
_Avoid_: Document, record, hit

**Shortcut**:
A Search Entry that takes the learner to an app or page (e.g. DSA Yatra, Leaderboard, Webinars) rather than to content.
_Avoid_: Quick link, nav link

### Selling

**Pricing Surface**:
The learner-visible places that present plans and prices to choose from: the Pricing nav links, the `/pricing` pages, and the "View plans" / "Upgrade" calls-to-action that lead to them. Hiding it never stops selling; locked content still leads to checkout.
_Avoid_: "Pricing" on its own (ambiguous with what we charge)

### Site control

**Site Setting**:
An admin-controlled, per-environment switch that changes what every learner sees or receives within minutes and without a release (e.g. Site Search on/off, Pricing Surface on/off, Daily Nudges on/off). A Site Setting nobody has set keeps today's behaviour.
_Avoid_: Feature flag (TBE does not target individual learners or run experiments with it), env var, config

### Learner Emails

**Learner Email**:
An email TBE sends on its own initiative to motivate a learner: celebrating progress, nudging them to keep learning, or inviting them into the community. Account emails (welcome, enrollment confirmation, payments) are not Learner Emails.
_Avoid_: Engagement email (Engagement already names a Point Event class), marketing email, newsletter

**Triggered Email** / **Scheduled Email**:
A Triggered Email is caused by the learner's own achievement (Completion Emails, and leaderboard emails at **Period Close**). A Scheduled Email goes out on TBE's clock (Daily Nudge, Community Invite). A learner gets at most one Scheduled Email per IST day, and that limit never holds back a Triggered Email.
_Avoid_: Cron email, campaign, transactional email

**Completion Email**:
The Triggered Email celebrating a learner finishing a course or interview sheet, sent moments after it happens. A learner gets at most one per course or sheet, ever, and there's no backfill: finishes from before launch, or from while Completion Emails were switched off, never get one later.
_Avoid_: Certificate email (the certificate is claimed separately), milestone email

**Daily Nudge**:
The 19:00 IST Scheduled Email that points a learner at their **Next Step**. It goes only to learners who did a Learning Action in the previous 7 days, have a started-but-unfinished course or interview sheet, and haven't done a Learning Action yet today. It's a streak-saver for active learners, not a way to win back dormant ones.
_Avoid_: Daily digest, daily recap, reminder, reactivation

**Next Step**:
The one Learning Item a Learner Email sends a learner to: the first unfinished chapter or question, in content order, of the course or sheet they most recently made progress on.
_Avoid_: Recommendation (that's choosing new content), resume point

**Community Invite**:
The Sunday 11:00 IST Scheduled Email inviting a learner who signed up or did a Learning Action in the last 90 days into the TBE WhatsApp community. It stops for good once they are **Community Joined** or have had 4 invites.
_Avoid_: Newsletter, weekly digest

**Community Joined**:
TBE's record that a learner opened the community link from a Community Invite. TBE can't see WhatsApp membership, so the click stands in for joining.
_Avoid_: Community member (TBE doesn't know membership)

**Email Preference**:
A learner's on/off switch for one kind of Learner Email: Completion Emails, Daily Nudges, Community Invites or leaderboard emails. Each is on by default and can be changed from the profile or from the one-click unsubscribe link in each email; that link can also turn every kind off at once.
_Avoid_: Subscription (that's a paid plan), opt-in, notification settings

## Relationships

- A learner has many **Point Events**; their sum is **Lifetime Points**, which determines one **Level**.
- A **Period Score** is derived from the subset of Point Events that are **Learning Actions** and fall inside that **Period**.
- Each **Period** has exactly one global **Leaderboard**; each learner with a non-zero Period Score has one **Rank** on it.
- A learner has many **Success Stories**; only those approved in **Story Review** are on the **Hall of Fame**.
- **Site Search** returns **Search Entries**; a Search Entry for a chapter or question points at exactly one piece of content that contains it.
- Every **Learner Email** is either a **Triggered Email** or a **Scheduled Email**, and a learner has exactly one **Email Preference** per kind. Each kind except leaderboard emails is also switched on or off for everyone by its own **Site Setting**.
- A learner gets at most one **Completion Email** per course or interview sheet, at most 4 **Community Invites** in total, and at most one **Scheduled Email** per IST day.

## Example dialogue

> **Dev:** Priya enrolled in three courses today — does that move her up the Daily leaderboard?
> **Domain expert:** No. Enrolling is an engagement Point Event; it raises her Lifetime Points and might level her up, but it isn't a Learning Action, so her Period Score is unchanged.
> **Dev:** And if she completes a question and then un-completes it?
> **Domain expert:** Two Point Events: +10 then −10. Her Period Score nets to zero.
> **Dev:** Priya ticks the last question of her interview sheet at 6 PM, un-ticks it, then ticks it again. How many emails does she get?
> **Domain expert:** One Completion Email. Re-finishing never sends another. She gets no Daily Nudge that evening either, because she already did a Learning Action today.
> **Dev:** Rahul learned on Friday but not yet on Sunday. Does he get the Sunday Community Invite and the 7 PM Daily Nudge?
> **Domain expert:** Only the 11 AM Community Invite. A learner gets at most one Scheduled Email per day, so the nudge is skipped. If he'd finished a course that day, the Completion Email would still go out; Triggered Emails don't count toward the limit.

## Flagged ambiguities

- "Leaderboard points" was used for both lifetime totals (legacy `/gamification/leaderboard` route) and period sums — resolved: rankings use **Period Score** only; **Lifetime Points** are never ranked in v1.
- "Engagement emails" was used for all three new emails, but **Engagement Action** already names a Point Event class. Resolved: the umbrella term is **Learner Email**, and "engagement" stays reserved for Point Events.
- "Remove Pricing" was used to mean hiding the **Pricing Surface** — resolved: TBE keeps selling premium content and prices are unchanged; only the surface that presents plans goes away.
