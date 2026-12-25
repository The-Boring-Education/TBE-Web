# DSA Yatra dashboard resume: design

PRD: none (dashboard improvement) · App: `apps/dsayatra` · Status: approved (2026-12-25)

## 1. Frame

- **User and situation:** a DSA Yatra learner coming back to `/dashboard`, usually
  on a phone between classes or after work, with 10–20 minutes to practise.
- **Job:** solve the next question without working out where they stopped.
- **Blocker today:** the dashboard has no real resume. **Start Solving** and
  **Continue Solving** ("Pick up where you left off.") both open `/sheets` with
  Arrays expanded, whatever the learner has solved. At 390px the first screen is
  the greeting, a decorative laptop and goal cards. **Start Solving** is 1,382px
  down and **Continue Solving** is 2,194px down (measured locally, see §2).
- **Primary action:** open the learner's next unsolved, unlocked question.
- **Success metric / guardrail:** share of dashboard visits that click the resume
  button and then complete a question in the same session (baseline: not
  measurable today, because both old CTAs did the same thing) / upgrade clicks
  and `begin_checkout` from DSA Yatra must not drop for free learners.
- **Out of scope:** the goal cards' fallback values, social links, weekly chart
  and the hard-coded 399 total (see §7).

## 2. What exists and references

- **Current flow:** `/dashboard` → **Start Solving** or **Continue Solving** →
  `/sheets` (Arrays open) → find the question → open it. That's three to five
  taps and a scan through the list, and the learner must remember where they were.
- **Already works:** `/sheets?topic=<topic>&question=<slug>` opens a question
  directly. `useDsaTopicSummaries` returns syllabus-ordered topics with
  `solved`, `accessibleCount` and `accessibleSolved`. `useDsaQuestionsForTopic`
  returns a topic's questions with `isLocked`, using the same query cache as the
  sheet, so the deep link opens without a second fetch.
- **Local evidence** (outside the repo): `~/Downloads/tbe-qa-dsayatra-resume/screenshots/before-*.png`
  for a new learner, a learner part-way through Arrays, and a free learner who
  has solved every free question, at 1440×900 and 390×844.
- **References:**
  - Coursera, Khan Academy and Duolingo make **Continue**, deep-linked to the
    exact lesson, the primary dashboard action
    ([learning platform patterns](https://ux.detroit3d.com/patterns/learning-education-platforms.html)).
    _Take:_ one deep-linked resume action at the top. _Leave:_ streak pressure.
  - Brilliant's "Pick up where you left off" names the course, level and lesson
    ([re-engagement examples](https://screensdesign.com/articles/learning-app-re-engagement-screen-examples/)).
    _Take:_ name the exact question so the learner can check the promise.
    _Leave:_ time estimates, because we don't have reliable ones.
  - LeetCode study plans put the next unsolved problem one tap away. _Leave:_
    dense stats ahead of the action.

## 3. Flow

```mermaid
flowchart TD
  entry["/dashboard (nav, login redirect, bookmark)"] --> load{"Topic summaries loaded?"}
  load -- loading --> skel["Card skeleton"]
  load -- failed --> err["Couldn't load your next question · Try again · Open sheets"]
  load -- ok --> pick{"First topic with unsolved, unlocked questions?"}
  pick -- yes --> q{"First unsolved, unlocked question in that topic?"}
  q -- found --> next["Start here / Up next card → /sheets?topic=…&question=…"]
  q -- not found --> topic["Open <Topic> → /sheets?topic=…"]
  pick -- "no, but locked questions remain" --> free["Free questions done → Lifetime Access / Revise"]
  pick -- "no, all solved" --> done["Sheet complete → Start revision"]
  next --> sheet["Question opens in /sheets"]
```

Signed-out visitors never reach the dashboard (`ProtectedRoute` → `/login`).
Paid learners have no locked questions, so they go from **Up next** straight
to **Sheet complete**.

## 4. States

| Card state          | User                              | Data                                      | What the user sees                                                                          |
| ------------------- | --------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Loading             | any                               | summaries or topic questions in flight    | Skeleton at the card's final size (no layout shift), `aria-busy`                            |
| Error               | any                               | summaries or topic questions failed       | "Couldn't load your next question." · **Try again** · **Open sheets**                       |
| Start here          | first visit (0 solved)            | next question found                       | Eyebrow "Start here", question title, topic, **Solve first question**                       |
| Up next             | returning                         | next question found                       | Eyebrow "Up next", question title, topic, **Solve next question**, link **All topics**      |
| Topic fallback      | any                               | summary says unsolved, list has none      | Eyebrow "Up next", topic name, **Open \<Topic\>**                                           |
| Free questions done | free                              | every free question solved, locked remain | "You've solved every free question" · **See Lifetime Access** · **Revise solved questions** |
| Sheet complete      | paid, or free with nothing locked | everything solved                         | "You've solved every question" · **Start revision**                                         |
| Long title          | any                               | e.g. "Zomato Delivery — Maximum Profit…"  | Wraps to two lines, then truncates. The full title stays in `title`                         |
| Slow (>3s)          | any                               | —                                         | Skeleton stays. The rest of the dashboard renders independently                             |

## 5. Options

| Option                         | Idea                                                                             | Strengths                                                                                     | Costs                                                                                    | Fit to frame |
| ------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------ |
| **A. Up next card at the top** | One card under the greeting names the next question and deep-links to it         | Answers "what now?" on the first screen at 390px and 1440px. One primary action. Small change | Goal cards move further down. The decorative laptop hides below `xl`                     | Strong       |
| B. Topic path strip            | Duolingo-style horizontal row of topics with progress and the current one marked | Shows the whole syllabus and where you are                                                    | Two decisions (pick topic, then question). Horizontal scroll on mobile. Bigger build     | Medium       |
| C. Sticky mobile resume bar    | Keep the layout and add a fixed "Continue" bar above the bottom nav              | Always visible on mobile                                                                      | Covers content and competes with the bottom nav and chat bubble. Does nothing on desktop | Weak         |

**Chosen:** A. It puts the exact next question on the first screen for every
learner and reuses the sheet's deep link and caches. **Trade-off:** the goal
cards drop below the fold on mobile, and the laptop illustration shows only
from `xl` (1280px) up, where it fits beside the card.

```text
390px                                  1440px
┌──────────────────────────────┐       ┌───────────────────────────────────────────────┐
│ DSA YATRA                    │       │ DSA YATRA                         [Edit Goal] │
│ Welcome back, Asha! 👋        │       │ Welcome back, Asha! 👋               (laptop)  │
│ [in][gh][lc]                 │       │ ┌ UP NEXT ────────────────────────┐           │
│ [Edit Goal]                  │       │ │ Virat Kohli's Run Tracker…      │           │
│ ┌ UP NEXT ─────────────────┐ │       │ │ Arrays                          │           │
│ │ Virat Kohli's Run        │ │       │ │ [Solve next question →] All topics          │
│ │ Tracker — Find the Pivot │ │       │ └─────────────────────────────────┘           │
│ │ Arrays                   │ │       │ [Timeline] [Experience] [Focus] [Target]      │
│ │ [Solve next question  →] │ │       └───────────────────────────────────────────────┘
│ │ All topics               │ │
│ └──────────────────────────┘ │
│ [Timeline] [Experience]      │
└──────────────────────────────┘
```

## 6. Specification

- **Components:** a new local `DsaUpNextCard` in `apps/dsayatra/src/components/dashboard/`.
  It's specific to DSA Yatra, so it stays in the app. The next-step logic is a
  pure `resolveDsaNextStep` in `@tbe/utils` (`dsaNextStep.ts`) so it can be
  unit-tested. Reuse `useDsaTopicSummaries`, `useDsaQuestionsForTopic`,
  `useDsaCompletedQuestions`, `encodeDsaTopicForUrl`,
  `encodeDsaQuestionTitleForUrl` and `TOPIC_LABELS`. Navigate with `next/link`
  and reuse the lucide icons already on the page.
- **Rules:** topics follow the summaries' syllabus order. The candidate is the
  first topic with `accessibleSolved < accessibleCount`. The next question is
  its first question that's neither locked nor completed. Free questions are
  done when no topic has accessible unsolved questions but some topic has
  `count > accessibleCount`. Otherwise the sheet is complete.
- **De-duplication:** remove the **Continue Solving** card from "Recommended
  for you", because it promised a resume it didn't deliver. Demote **Start
  Solving** in Overall Progress to an outline **Browse all topics** button, so
  the page has one primary action.
- **Responsive:** the card is full width at 390px, `max-w-xl` from `md` and
  440px from `xl`, where the laptop sits beside it. The laptop is hidden below
  `xl`, because from `md` to `lg` it would sit under the card. The button is full
  width on mobile (label only, no arrow, so it stays on one line) and auto width
  from `sm`. Actions wrap to a new row rather than overflow the card.
- **Accessibility:** the card is a `<section aria-labelledby>`. The primary
  action is a real link with a visible focus ring and at least 44px tall. White
  on `#FF4D4D` is 3.27:1 and fails for small text, so the button uses
  `#D92D2D` (4.81:1) and the brand red stays on the accent icon and eyebrow.
  The skeleton uses `aria-busy` and `motion-reduce`. Long titles keep the full
  text in `title`.
- **Copy:**

| Element                | Text                                                                            |
| ---------------------- | ------------------------------------------------------------------------------- |
| Eyebrow (new)          | Start here                                                                      |
| Eyebrow (returning)    | Up next                                                                         |
| Button (new)           | Solve first question                                                            |
| Button (returning)     | Solve next question                                                             |
| Secondary link         | All topics                                                                      |
| Topic fallback button  | Open \<Topic\>                                                                  |
| Free done: title       | You've solved every free question                                               |
| Free done: body        | Lifetime Access opens the other \<n\> questions, plus visualizers and patterns. |
| Free done: buttons     | See Lifetime Access · Revise solved questions                                   |
| Complete: title / body | You've solved every question / Revise them to keep the patterns fresh.          |
| Complete: button       | Start revision                                                                  |
| Error: title / body    | Couldn't load your next question / Check your connection and try again.         |
| Error: buttons         | Try again · Open sheets                                                         |
| Overall Progress       | Browse all topics                                                               |

- **Analytics:** no new events. The delegated `ui_click` reads
  `data-tbe-analytics-id` (`dsa_dashboard_resume`, `dsa_dashboard_resume_upgrade`,
  `dsa_dashboard_resume_revise`, `dsa_dashboard_resume_retry`) and
  `data-tbe-surface="dsa_dashboard"`. Pair it with `question_complete`
  (`source: dsa_sheets`) in the same session in a GA4 exploration. Review two
  weeks after release.

## 7. Open questions

- [ ] The goal cards show invented fallbacks ("4 - 6 months", "Top tech",
      "Nitin") when the profile has no value. Show "Not set · Edit goal"
      instead? (owner: product)
- [ ] The weekly chart only highlights today, and the "All Time" dropdown
      doesn't open. Remove them or wire them to real data? (owner: product)
- [ ] Topic summaries count questions by primary topic (Arrays: 53), while the
      sheet lists every question tagged with the topic (Arrays: 78). Which is
      the official count? (owner: engineering)
- [ ] Add a dedicated resume event if filtering GA4 `ui_click` proves too
      noisy? (owner: growth)
