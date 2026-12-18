# PRD: Content Discovery System

Status: proposed · Owner: @imsks · Sprint 49 (release/v-2.28) · Ticket: [Develop Content Discovery System](https://app.notion.com/p/Develop-Content-Discovery-System-42d32c1a15e2803ab3cbf652305b92f3) · Slices: [slices.md](./slices.md) · Decision: [ADR 0010](../../adr/0010-rule-based-content-discovery.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) → **Content Discovery**

> **Source and assumptions.** The ticket says: "We've too much of content but User is not able to discover it in proper order. Ask User what they want and Bring Content Components as per", and points at a Claude artifact as the model to follow. That artifact needs a login and could not be read while writing this spec. Everything below that isn't in those two sentences or in today's code is marked **(assumption)** and should be checked against the artifact before S1 starts.

## Problem Statement

TBE has a lot of content: Shiksha courses, projects, interview sheets, quizzes, the DSA sheet and visualizers, On-Campus core subjects and aptitude, webinars and Resources roadmaps. It is spread across seven learner apps. A learner who lands on `/learn` doesn't know where to start or what to do next.

What exists today on the Learn dashboard (`packages/components/src/learn/LearnDashboardContainer.tsx`):

- **"Recommended for you" isn't personalised.** The rail and the Explore tab both render `RECOMMENDED_DISCOVERY_ITEMS`, the same hardcoded list of about 20 sheets, courses, core subjects and roadmaps for every learner.
- **A personalisation quiz exists but nobody can reach it.** `PersonalizationQuiz` asks for a topic, a goal and an experience level, then shows "Crafting your learning dashboard…". Nothing opens it: `handleOpenQuiz` is never called. Even if it ran, it saves the answers to `localStorage` only (so they are lost on another device), drops the goal, hardcodes `weeklyCommitment: "regular"`, and changes nothing on the dashboard.
- **What we already know about the learner isn't used.** Platform onboarding stores `occupation` (tech student, non-tech student, working professional) and `purpose[]` (learning tech, building projects, interview prep, job search) on the User. Prep Yatra and On-Campus onboarding store a preparation timeline. None of these affect what Learn shows.
- **Site Search knows the whole catalog.** Every published, active piece of content in every app is already loaded as a **Search Entry** (`apps/api/src/lib/search/sources/*`), with its app, path and whether it's premium. Discovery can use the same catalog instead of a hand-kept list.

## Solution

Ask the learner a few questions, then show them the content that fits, in the order to do it.

- **Discovery Answers.** On `/learn`, a learner who hasn't answered yet sees four short questions, one per screen (each can be skipped):
  1. **What do you want right now?** Crack a job or placement · Learn a new skill · Get good at DSA · Build projects · Not sure yet. This is the **Discovery Goal**.
  2. **Which area?** Web development · Backend · AI / ML · Computer science fundamentals · Not sure yet. Shown for every goal except "Get good at DSA" **(assumption: topic list cut down to what TBE has content for)**.
  3. **Your level:** Beginner · Intermediate · Advanced (today's quiz wording).
  4. **Time per week:** under 3 hours · 3–7 hours · 7+ hours **(assumption)**.
- The answers are saved on the learner's account, so they follow the learner across devices and apps. They are pre-filled from what onboarding already knows **(assumption: purpose → goal, as in Implementation Decisions)**.
- **For You.** The "Recommended for you" rail becomes the learner's ordered list of **Recommendations**: up to 12 pieces of content (courses, sheets, projects, quizzes, DSA, core subjects, roadmaps) in the order to take them. Each card says why it's there ("Start here: you're a beginner in web development"). Content they've already enrolled in or finished is left out; "Continue learning" covers it.
- **Change my answers** is one click away from the rail, and the list updates right away.
- **Premium content** can be recommended. It shows its title and a lock badge and opens its normal page, where the existing paywall applies. Its premium body is never exposed, the same rule as Site Search.
- **Behind a Site Setting.** `contentDiscovery` is off by default. While it is off, `/learn` looks exactly as it does today (the static rail, no questions).

## User Stories

Learner: telling TBE what I want

1. As a new learner on `/learn`, I want to be asked what I'm here for, so that I don't have to work out where to start myself.
2. As a learner, I want the questions to take under 30 seconds, one tap per screen, so that they don't feel like a form.
3. As a learner, I want to skip the questions, so that I can go straight to the dashboard. I'm not asked again in the same browser session.
4. As a learner who told TBE at sign-up that I'm here for interview prep, I want that answer pre-selected, so that I'm not asked the same thing twice.
5. As a learner, I want my answers saved to my account, so that I see the same recommendations on my phone and my laptop.
6. As a learner, I want to change my answers at any time from the rail, so that recommendations follow me when my goal changes.

Learner: seeing content in order

7. As a learner, I want "Recommended for you" to show content that matches my goal, area and level, so that I'm not scrolling past things that don't apply to me.
8. As a learner, I want the list in the order to take it (first → next), so that I know what to do first.
9. As a learner, I want each recommendation to say in one line why it's there, so that I trust the list.
10. As a learner, I want a mix of formats (a course, a sheet, a quiz, a roadmap) when my goal needs them, so that I'm not shown ten of the same kind.
11. As a learner, I don't want to see content I've already enrolled in or finished, so that the list is always about what's next.
12. As a learner who picked "Not sure yet", I want a sensible beginner path, so that I still get somewhere to start.
13. As a learner with little time per week, I want shorter things first (a quiz, a roadmap, a short course), so that I can make progress in the time I have **(assumption)**.
14. As a learner, I want premium content shown with a lock and its normal page, so that I know it exists and what unlocking it gives me, without being misled into thinking it's free.
15. As a learner on a slow connection, I want the dashboard to load even if recommendations fail, falling back to today's list, so that discovery never blocks learning.

Content team and admins

16. As an admin, I want to turn Content Discovery on or off per environment in Admin → Site Settings, so that it can be tried on Dev and rolled back on Prod without a release.
17. As the content team, I want new content to show up in recommendations without anyone editing a list, so that the catalog never goes stale.
18. As the content team, I want the rules that map answers to content in one readable file in code, so that changing "what a beginner in web development sees first" is a small PR.

Product insight

19. As Sachin, I want to see how many learners answer, skip or change their answers, and how often they click a recommendation, so that I can tell whether discovery helps.

Developers

20. As a developer, I want the matcher to be a pure function of answers, catalog and the learner's progress, so that it's easy to unit test.

## Implementation Decisions

### Discovery Answers (stored on the User)

- New optional sub-document on the User model: `discovery: { goal, area, level, weeklyTime, skipped, answeredAt }`. Goal, area, level and weekly time are string unions in `@tbe/types` with option lists in `@tbe/constants`. No TypeScript `enum`.
- `GET /api/v1/user/discovery` returns the learner's answers (or the pre-filled defaults) and their Recommendations. `PUT /api/v1/user/discovery` saves answers. Both are behind `withUserAuth`. A learner can only read and write their own.
- **Pre-fill (assumption):** `purpose` `INTERVIEW_PREP` or `JOB_SEARCH` → goal "Crack a job or placement"; `BUILDING_PROJECTS` → "Build projects"; `LEARNING_TECH` → "Learn a new skill". When several apply, the order above wins. A learner who has onboarded to Prep Yatra or On-Campus defaults to "Crack a job or placement". `occupation` `NON_TECH_STUDENT` defaults the level to Beginner. Pre-filled values are only defaults: nothing is saved until the learner confirms or skips.
- **Today's localStorage answers:** if `tbe_personalization_<userId>` exists, its `interests` and `experienceLevel` are mapped onto area and level as defaults, then sent once with the first save.
- `UserInterest` is **not** used. It records interest in products (Prep Yatra subscription, AI Mentor, cohorts, newsletter), not what a learner wants to learn.

### Catalog: Site Search's Search Entries

- Recommendations come from the same source loaders and cached index as Site Search (`apps/api/src/lib/search`). No new content model, no new loaders, and the same "published and active only" rule.
- Only content containers can be recommended: `course`, `project`, `interview-sheet`, `quiz`, `dsa-visualizer`, `webinar`, `resource`, plus Shortcuts to DSA Yatra and On-Campus core subjects / aptitude. Chapters and single questions never are.
- The catalog works even when Site Search itself (the `siteSearch` Site Setting) is off. The two settings are independent.

### Matcher (rule-based, see ADR 0010)

- Lives in `apps/api/src/lib/discovery/`. It is a pure function `recommend(answers, catalog, progress) → Recommendation[]`.
- **Discovery Rules** (one file in code) map each goal to an ordered list of **steps**. A step is a set of kinds plus topic keywords, with an optional level, and a short "why" template. Example **(assumption)**: _Crack a job or placement_ → a placement roadmap → the DSA sheet → the area's interview sheet → a core-subject or aptitude quiz → mock interview content.
- Each step is filled from catalog entries whose title, keywords or description match the area's keywords (Site Search's synonym list is reused). Level is matched from keywords for now ("logic building", "basics", "zero to one" count as beginner), because content has no level field **(assumption: see open question 3)**.
- Ordering is: step order first, then within a step the strongest keyword match, with free before premium when they tie. At most 3 entries per kind and 12 overall. Entries the learner has enrolled in or completed are dropped.
- If no entries are found, the fallback is the "Not sure yet" beginner path, then today's static list, so the rail is never empty.
- Results are computed per request. No per-learner caching in v1; the catalog itself is already cached for 10 minutes.

### UI (shared component library)

- `PersonalizationQuiz` is reused and extended rather than rebuilt. It gets the fourth question, real goal and area options, a skip, and a "Change my answers" entry point. It keeps its look; animations stay in Framer Motion.
- The "Recommended for you" rail renders `Recommendation`s with the existing `DashboardDiscoveryCard`, plus a "why" line and the lock badge for premium content.
- Data fetching uses `@tbe/query` with a new query key. A failure falls back to today's `RECOMMENDED_DISCOVERY_ITEMS`.

### Site Setting

- New key `contentDiscovery` in `SITE_SETTING_DEFAULTS` (`false`) and `SITE_SETTING_DETAILS`. Admin → Site Settings picks it up with no other change.

### Analytics (S4)

- New catalog events in `@tbe/analytics` (ADR 0006): `discovery_answers_saved` (goal, area, level, weekly_time, prefilled), `discovery_skipped`, `recommendation_click` (kind, position, goal), with `source: "for_you"`. Plus a `discovery` funnel: answers saved → recommendation click → enrol.

## Testing Decisions

- **Unit (Vitest, `apps/testing/src/unit`):** the matcher against a fixed catalog fixture. Each goal produces its steps in order, enrolled and completed content is excluded, the per-kind and overall caps hold, premium entries are marked, the fallback works when nothing matches, and the pre-fill mapping is correct. Assert on what a learner would see (ids in order, reasons), not on internal scores.
- **API (Vitest, `apps/testing/src/api`):** `GET`/`PUT /user/discovery` reject an anonymous request, never read or write another learner's answers, and validate unknown option values.
- **E2E (Playwright, one smoke on Platform):** with `contentDiscovery` on and the API stubbed with fixtures, a new learner sees the questions, answers them, and sees an ordered For You rail. "Change my answers" updates it. With the setting off, `/learn` shows today's rail and no questions.
- **Prior art:** the Site Search unit tests for the index and its Playwright smoke.

## Out of Scope

- Machine learning, embeddings, LLM ranking, collaborative filtering ("learners like you…").
- A level, duration or topic field on every content type. Keywords stand in for v1.
- Discovery on apps other than Platform `/learn` (a later slice: DSA Yatra, On-Campus, Prep Yatra homes).
- Emails or notifications built on Discovery Answers (Learner Emails may use them later).
- Admin editing of Discovery Rules in the UI. They are a code file in v1.
- Changing onboarding (`apps/onboarding`) or the Prep Yatra / On-Campus onboarding questions.
- Changing prices, paywalls or what premium unlocks.

## Further Notes

Open questions for Sachin (answer on the PR, or paste the artifact into the ticket):

1. **The artifact.** Which parts of the Claude artifact must v1 match: the questions, the layout of the results ("components"), the ordered path, anything else?
2. **The questions.** Are goal, area, level and time per week the right four? Is the area list right?
3. **Level.** Is inferring level from keywords good enough for v1, or should admins tag courses and sheets with a level first?
4. **Where it lives.** Is it only the `/learn` rail, or a full "Your path" section or page too?
5. **When to ask.** Only on the first visit to `/learn` after it's switched on (this spec), or also right after onboarding?
