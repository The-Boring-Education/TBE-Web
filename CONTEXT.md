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

### Payments & Access

**One-Time Product**:
A product bought with a single payment that unlocks it for life: DSA Yatra, On-Campus, and each premium interview sheet or course. An **Owner** can't buy it again.
_Avoid_: Lifetime subscription

**Subscription Product**:
A product whose access lasts for a paid period and can be renewed. Today only Prep Yatra.
_Avoid_: Membership

**Plan**:
One priced way to buy a product, shown on its pricing page and identified within the product by its **Plan Key**. A One-Time Product sells exactly one Plan.
_Avoid_: Tier, package, SKU

**Plan Key**:
The short name of a Plan within its product: `lifetime` for DSA Yatra, `oncampus` for On-Campus. Coupons target Plan Keys, so no two products share one.
_Avoid_: SKU, product id

**Sellable Plan**:
A Plan learners can see and buy right now. It must be active and, for a One-Time Product, one-time (no duration).
_Avoid_: Live plan

**Retired Plan**:
A Plan taken off sale for good, such as DSA Yatra's old 3 and 6-month Plans and On-Campus's old 1, 3, 6 and 12-month Plans. Learners who bought it keep their access.
_Avoid_: "Removing pricing" (that means hiding the Pricing Surface)

**Purchase**:
A successful payment for a Plan, an interview sheet or a course.
_Avoid_: Order (an order can fail), transaction

**Product Access**:
A learner's right to a product's premium content. For DSA Yatra, On-Campus and Prep Yatra it is held as **Access Records**; for an interview sheet or course it comes from its Purchase.
_Avoid_: Subscription (for one-time products), entitlement, "paid user"

**Access Record**:
The proof that one learner has Product Access to DSA Yatra, On-Campus or Prep Yatra. It has an **Access Source**, a start date and, for a Subscription Product, an end date. If a learner has Access Records for a product, those records alone decide access.
_Avoid_: Subscription

**Access Source**:
Why an Access Record exists: a **Purchase**, an **Admin Grant**, or a backfill that grandfathered or repaired a past Purchase.

**Lifetime Access**:
Product Access with no end.
_Avoid_: Permanent plan, lifetime subscription

**Owner**:
A learner who currently has Product Access to a One-Time Product.
_Avoid_: Subscriber, customer

**Admin Grant**:
An admin giving an existing learner Lifetime Access to a product without a Purchase, always with a note.
_Avoid_: Comp, free access

**Revoke**:
An admin ending a learner's Access Records for a product, always with a note (for example a refund reference). The learner's Purchase stays as it was, and they can buy or be granted access again.
_Avoid_: Refund (refunds happen in the payment gateway), ban

**Grandfathering**:
Giving Lifetime Access to everyone who bought a time-limited DSA Yatra or On-Campus Plan before the product became a One-Time Product.
_Avoid_: Migration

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

### Analytics

**Analytics Event**:
A named product action sent to GA4 from the one catalog in `@tbe/analytics` (`ANALYTICS_EVENTS`), with flat, typed params. Names are snake_case.
_Avoid_: Tracking call, log, action (overloaded with Point Events)

**Origin**:
Where an Analytics Event came from: the app (`app_id`, fixed per app), the page (`page_path`) and the component or surface (`source`). Marketing origin (campaign, referrer) is GA4's session source.
_Avoid_: Surface on its own (it is just how delegated clicks set `source`)

**Funnel**:
An ordered list of Analytics Events in `ANALYTICS_FUNNELS` (e.g. checkout: `begin_checkout` → `add_payment_info` → `purchase`), reported by the admin growth-analytics API.
_Avoid_: Flow, journey

**Server Event**:
An Analytics Event sent by the API through the GA4 Measurement Protocol rather than the browser, used when the server is the source of truth (e.g. `purchase` on a confirmed payment).

### Site control

**Site Setting**:
An admin-controlled, per-environment switch that changes what every learner sees or receives within minutes and without a release (e.g. Site Search on/off, Pricing Surface on/off, Daily Nudges on/off). A Site Setting nobody has set keeps today's behaviour.
_Avoid_: Feature flag (TBE does not target individual learners or run experiments with it), env var, config

### Shiksha Courses

**Course**:
A Shiksha learning path made of ordered **Course Steps**, with its own **Course Landing Page**. Learners enroll to track progress and earn a certificate.
_Avoid_: Program, class

**Free Course**:
A Course with no price (or a price of 0). Any logged-in learner can enroll and read every Course Step.
_Avoid_: Non-premium course

**Paid Course**:
A Course with a price above 0, in whole rupees. It is a One-Time Product: a learner gets the full Course by making a Purchase, which makes them its Owner. A coupon only changes what one buyer pays; it never makes a Paid Course free for everyone. Raising, lowering or adding a price never takes access away from learners who already enrolled or bought.
_Avoid_: Premium course, SKU

**Course Landing Page**:
The public page that sells a Course: one shared template whose sections (hero, why learn this, who it's for, what you'll build, curriculum, outcomes, testimonials, FAQ, final call to action) are filled in by admins and hidden when empty. Each Course picks one **Course Theme**.
_Avoid_: Course detail page, sales page

**Course Theme**:
One of a small set of designer-made colour palettes a Course Landing Page can use. Admins choose a theme; they never pick raw colours.
_Avoid_: Branding, skin

**Course Step**:
One entry in a Course's ordered list: either a **Chapter** or a **Mini Project**. Each step is a Learning Item. A step can be optional; the certificate needs every required step.
_Avoid_: Lesson, module, unit

**Chapter**:
A Course Step the learner reads or watches (text and video). Done when the learner marks it complete.
_Avoid_: Lesson

**Mini Project**:
A Course Step where the learner builds something from a brief and a requirements checklist, placed by admins wherever it fits (typically every 2–3 Chapters). Optional unless an admin marks it required. Done when the learner makes a **Project Submission**; there is no review.
_Avoid_: Assignment, Project (that is the separate Projects product), exercise

**Project Submission**:
A learner's link to what they built for a Mini Project: a GitHub repo, plus an optional live link. The learner can change it later; changing it never earns more points.
_Avoid_: Assignment upload

**Projects Built**:
How many of a Course's Mini Projects a learner has submitted, out of the total, shown when they finish the Course.
_Avoid_: Project score

**Free Preview**:
A Course Step of a Paid Course that any enrolled learner can open without buying. Admins choose which steps are Free Preview; the first Chapter is by default. Anyone logged in can enroll in a Paid Course to read its Free Preview steps.
_Avoid_: Sample, trial

**Full Access**:
A learner's right to open every Course Step of a Course. Every enrolled learner has it for a Free Course. For a Paid Course, a learner has it when they are its Owner or when they enrolled while the Course was free.
_Avoid_: Premium access, unlocked

**Locked Step**:
A Course Step of a Paid Course that is not Free Preview, seen by a learner without Full Access. Its title shows everywhere, but its content never leaves the server; opening it offers the Purchase instead.
_Avoid_: Premium chapter, paywalled chapter

**Coupon**:
A code that lowers what one buyer pays for the products it applies to, by a percentage or a flat rupee amount, never below ₹0. A Coupon that names no products applies to every product.
_Avoid_: Discount code, promo

**Featured Coupon**:
The one Coupon a Paid Course advertises on its Course Landing Page and applies automatically when the learner clicks Buy.
_Avoid_: Launch price (the Course's price itself never changes for a Featured Coupon)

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
The one Learning Item a Learner Email sends a learner to: the first unfinished required **Course Step** or question, in content order, of the course or sheet they most recently made progress on. Optional steps are never a Next Step, and a course whose next step is a **Locked Step** for the learner is passed over, so a Learner Email never sends a learner to a paywall.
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
- A **One-Time Product** has exactly one **Sellable Plan**; a **Subscription Product** may have several.
- A **Purchase** of DSA Yatra or On-Campus creates exactly one **Access Record**.
- **Revoke** beats **Purchase**: a learner whose Access Records for a product are all revoked has no Product Access, even though their Purchase stands.
- DSA Yatra and On-Campus never unlock each other. On-Campus Product Access also unlocks premium interview sheets.
- A learner has many **Success Stories**; only those approved in **Story Review** are on the **Hall of Fame**.
- **Site Search** returns **Search Entries**; a Search Entry for a chapter or question points at exactly one piece of content that contains it.
- A **Course** has one ordered list of **Course Steps**; each is a **Chapter** or a **Mini Project**. A learner has at most one **Project Submission** per Mini Project; their **Projects Built** counts them.
- A **Paid Course** has zero or more **Free Preview** steps; every other step is a **Locked Step** for a learner without **Full Access**.
- A Paid Course can have many **Coupons** that apply to it and at most one **Featured Coupon**, which is one of them.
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

> **Dev:** Riya bought a 1-month On-Campus Plan last year. Does she still have access now that On-Campus is a One-Time Product?
> **Domain expert:** Yes. Grandfathering gave her Lifetime Access. Her old Plan is a Retired Plan, so nobody can buy it any more, but her access doesn't depend on it.
> **Dev:** And if she asks for a refund?
> **Domain expert:** We refund her in Cashfree, then Revoke with the refund reference. Her Purchase still shows as successful; the revoked Access Record is what removes her access.

## Flagged ambiguities

- "Leaderboard points" was used for both lifetime totals (legacy `/gamification/leaderboard` route) and period sums — resolved: rankings use **Period Score** only; **Lifetime Points** are never ranked in v1.
- "Subscription" was used for every paid app (DSA Yatra, On-Campus, Prep Yatra). Resolved: only Prep Yatra is a **Subscription Product**; DSA Yatra and On-Campus are **One-Time Products** whose access lives in **Access Records**.
- "Remove pricing" was used both for hiding the pricing pages and for taking the old time-limited Plans off sale. Resolved: taking a Plan off sale is **Retiring** it; "remove pricing" only ever means hiding the Pricing Surface, and selling continues.
- "Lifetime" appears in **Lifetime Points** (gamification) and **Lifetime Access** (payments). The two are unrelated; always say which one you mean.
- "SKU" was used for a course's price — resolved: a **Paid Course** is a One-Time Product priced on the Course itself; there is no separate SKU or Plan for a course.
- "Free" was used both for a course with no price and for a learner who paid ₹0 with a coupon — resolved: only a **Free Course** is free for everyone; a 100%-off **Coupon** is still a Purchase.
- "MDX content" was used for all chapter content — resolved: existing Chapters stay Markdown; new Course Steps are written in MDX. Both render in the same learn page.
- "Engagement emails" was used for all three new emails, but **Engagement Action** already names a Point Event class. Resolved: the umbrella term is **Learner Email**, and "engagement" stays reserved for Point Events.
