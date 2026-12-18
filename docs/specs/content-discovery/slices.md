# Content Discovery System: slices

Spec: [PRD](./prd.md) · Decision: [ADR 0010](../../adr/0010-rule-based-content-discovery.md) · Ticket: [Develop Content Discovery System](https://app.notion.com/p/Develop-Content-Discovery-System-42d32c1a15e2803ab3cbf652305b92f3)

Each slice is a thin piece of work that goes end to end and can be shown or checked on its own.

**AFK** slices can be built and merged without a human decision. **HITL** slices need a person.

Every slice ships dark behind the `contentDiscovery` Site Setting (off by default) until S6.

## How to work a slice

1. Wait until its blockers are merged, and until the PRD's open questions that it depends on are answered.
2. Branch from `development` as `feat/content-discovery/sN-short-name`.
3. Open a draft PR into `development` titled `Content Discovery SN: <slice name>`, and link the slice's section in this file.
4. Meet the acceptance criteria. If a decision changes, update the [PRD](./prd.md) or this file in the same PR.

There are no GitHub issues for these slices. This file is the spec.

## Dependency graph

```mermaid
graph LR
  S1 --> S2
  S1 --> S3
  S1 --> S4
  S1 --> S5
  S2 & S3 & S4 --> S6
```

| #   | Slice                                                  | Type | Blocked by                |
| --- | ------------------------------------------------------ | ---- | ------------------------- |
| S1  | Ask, match and show: the For You rail on `/learn`      | AFK  | PRD open questions 1 to 3 |
| S2  | Pre-fill answers from onboarding and change them later | AFK  | S1                        |
| S3  | Your path: the ordered list beyond the rail            | AFK  | S1, open question 4       |
| S4  | Discovery analytics and funnel                         | AFK  | S1                        |
| S5  | Discovery on DSA Yatra, On-Campus and Prep Yatra homes | AFK  | S1                        |
| S6  | Dev and Prod rollout                                   | HITL | S2, S3, S4                |

---

## S1: Ask, match and show: the For You rail on `/learn`

Type: AFK · Blocked by: PRD open questions 1 to 3 · User stories: 1, 2, 3, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 20

### What to build

The tracer bullet: one learner answers the questions on `/learn` and sees content that fits, in order, from the live catalog.

- **Site Setting:** add `contentDiscovery` (default `false`) to `SITE_SETTING_DEFAULTS` and `SITE_SETTING_DETAILS` in `@tbe/constants`.
- **Types and options:** `DiscoveryGoal`, `DiscoveryArea`, `DiscoveryLevel`, `DiscoveryWeeklyTime`, `DiscoveryAnswers` and `Recommendation` in `@tbe/types`; option lists with labels in `@tbe/constants`.
- **Storage:** optional `discovery` sub-document on the User model (`goal`, `area`, `level`, `weeklyTime`, `skipped`, `answeredAt`).
- **Matcher:** `apps/api/src/lib/discovery/` with
  - `rules.ts`: the Discovery Rules, one ordered list of steps per goal
  - `recommend.ts`: the pure `recommend(answers, catalog, progress)`
  - the catalog read from Site Search's cached index (`getSearchIndex`), containers only
- **API:** `GET` and `PUT /api/v1/user/discovery`, both behind `withUserAuth`. `GET` returns `{ answers, recommendations }`. `PUT` validates every value against the option lists and returns the same shape. Progress (enrolled courses and sheets) comes from the queries behind `myCourses` and `mySheets`.
- **UI:**
  - On `/learn`, when the setting is on and the learner has no saved answers (and hasn't skipped in this session), open `PersonalizationQuiz` with the four questions and a Skip.
  - The "Recommended for you" rail renders the Recommendations with a "why" line and a lock on premium ones.
  - When the setting is off, or the request fails, the rail renders today's `RECOMMENDED_DISCOVERY_ITEMS` and no questions are asked.
- **Tests:** matcher unit tests and API route tests in `apps/testing`.

### Acceptance criteria

- [ ] With `contentDiscovery` off, `/learn` is unchanged: same rail, no questions, and no call to `/user/discovery`.
- [ ] With it on, a learner with no answers sees the questions once. Answering saves them to their account, and the rail then shows up to 12 Recommendations in step order, each with a reason.
- [ ] The same learner on another browser sees the same Recommendations without being asked again.
- [ ] Skipping closes the questions for the session and shows the "Not sure yet" beginner path.
- [ ] Content the learner is enrolled in or has completed never appears. At most 3 entries of one kind appear.
- [ ] Premium content shows a lock and links to its normal page. The response carries no premium body.
- [ ] Unpublished or inactive content never appears (it isn't in the Search Entry catalog).
- [ ] `GET`/`PUT /user/discovery` return 401 without a session, reject unknown option values with 400, and only ever touch the caller's own User.
- [ ] If the API fails, the rail falls back to today's list and the dashboard still loads.
- [ ] Unit tests cover each goal's order, exclusion, caps, premium marking and fallback.

## S2: Pre-fill answers from onboarding and change them later

Type: AFK · Blocked by: S1 · User stories: 4, 6

### What to build

- **Pre-fill.** When a learner has no saved answers, `GET /user/discovery` returns defaults derived from `purpose[]`, `occupation`, and whether they have onboarded to Prep Yatra or On-Campus (mapping in the PRD). If old `tbe_personalization_<userId>` localStorage answers exist, those win, and they are sent once with the first save.
- **Change my answers.** A link on the rail reopens the questions with the current answers selected. Saving refreshes the rail without a page reload.

### Acceptance criteria

- [ ] A learner whose onboarding purpose is "Interview prep" opens the questions with "Crack a job or placement" already selected.
- [ ] Pre-filled defaults are not saved until the learner confirms or skips.
- [ ] "Change my answers" reopens the questions pre-selected, and saving updates the rail in place.
- [ ] Unit tests cover the pre-fill mapping, including the precedence when several purposes apply.

## S3: Your path: the ordered list beyond the rail

Type: AFK · Blocked by: S1, PRD open question 4 · User stories: 8, 13

### What to build

The "proper order" view. A **Your path** section on the Learn dashboard (or the Explore tab, as decided in open question 4) shows the learner's Recommendations grouped by step ("Start here", "Next", "Then") rather than as one carousel. Weekly time trims each step: under 3 hours puts quizzes and roadmaps before long courses. The Explore tab's catalog filter uses the live catalog instead of `RECOMMENDED_DISCOVERY_ITEMS`.

### Acceptance criteria

- [ ] Your path shows the same Recommendations as the rail, grouped by step and in the same order.
- [ ] A learner with "under 3 hours" sees shorter formats first within each step.
- [ ] Explore lists live content from the catalog. Removing an item in Admin removes it within about 15 minutes.

## S4: Discovery analytics and funnel

Type: AFK · Blocked by: S1 · User stories: 19

### What to build

- Add `discovery_answers_saved`, `discovery_skipped` and `recommendation_click` to the `@tbe/analytics` catalog, with flat params as in the PRD and `source: "for_you"` (or `"your_path"`).
- Add a `discovery` funnel to `ANALYTICS_FUNNELS`: `discovery_answers_saved` → `recommendation_click` → the existing enrol event.

### Acceptance criteria

- [ ] Each event fires once per action, with its catalog params and no object-valued params.
- [ ] The funnel shows in the admin growth-analytics report.

## S5: Discovery on DSA Yatra, On-Campus and Prep Yatra homes

Type: AFK · Blocked by: S1 · User stories: 5

### What to build

A compact For You strip on each app's logged-in home that reads the same `/user/discovery` response, behind the same Site Setting. No new questions in those apps: a learner with no answers gets a link to `/learn` to answer them.

### Acceptance criteria

- [ ] A learner sees the same first Recommendations on every app.
- [ ] With the setting off, those homes are unchanged.

## S6: Dev and Prod rollout

Type: HITL · Blocked by: S2, S3, S4

### What to do

1. Turn `contentDiscovery` on in Admin → Site Settings on Dev.
2. Sachin answers the questions as each goal × level and checks the first five Recommendations. Rule changes go in `rules.ts` as small PRs.
3. After sign-off, release to Prod and turn the setting on there. Watch the discovery funnel for a week.
4. Then remove `RECOMMENDED_DISCOVERY_ITEMS` and the localStorage reading in a cleanup PR.
