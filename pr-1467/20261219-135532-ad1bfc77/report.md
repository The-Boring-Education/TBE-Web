## 🤖 Local QA: Shiksha Paid Courses C12: Add editable landing story sections

**Verdict: ✅ Ready.** Rebased onto C11's themed-price fix. The C12 diff is unchanged from the last QA. Every story section saves and shows on the public landing, cleared sections disappear along with their FAQ structured data, and the price is now readable on the Midnight theme.

|           |                                                                     |
| --------- | ------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c12-landing-story` at ad1bfc7            |
| **Stack** | Local Mongo, API, Platform, Admin                                   |
| **Data**  | `qa-c12-story-65`: a clone of Basics of Programming with JS, Midnight theme, ₹999 (was ₹1,999) |
| **Users** | `qa-admin65@tbe.local` (admin), `qa-learner65@tbe.local`, a logged-out visitor |

### Recordings

| Admin fills the story | Public landing | Admin clears FAQ and persona | Public landing after |
| --- | --- | --- | --- |
| [![a](videos/01-admin-story.gif)](videos/01-admin-story.mp4) | [![b](videos/02-public-landing.gif)](videos/02-public-landing.mp4) | [![c](videos/03-clear-sections.gif)](videos/03-clear-sections.mp4) | [![d](videos/04-public-cleared.gif)](videos/04-public-cleared.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | In Admin, I added a counter stat and a bar stat with a series, a persona with the Code icon, a "Not for you if" item and an FAQ. Each stat shows a Midnight-themed preview, and all of them save to `landing` | ✅ [shot](screenshots/01a-admin-bar-preview.png) |
| 2 | A 601-character FAQ answer shows `601/600` and the save stops on `faq.0.a`, with nothing written. The API returns 400 for it, 403 for a learner and 401 when logged out | ✅ [shot](screenshots/01b-admin-faq-limit.png) |
| 3 | The public landing shows the chart with the label "Frontend job openings in India went from 12k in 2022 to 48k in 2025", then the persona and the FAQ, which opens with Enter. `FAQPage` JSON-LD is in the SSR HTML | ✅ [shot](screenshots/02b-public-why-stats.png) |
| 4 | Removing the FAQ and the persona saves `faq: []` and drops `who`. The landing goes from the stats straight to the curriculum, and the `FAQPage` JSON-LD is gone | ✅ [shot](screenshots/04a-public-cleared.png) |
| 5 | On Midnight, the hero and CTA price ₹999 ~~₹1,999~~ is light (rgb(243,246,255) on rgb(11,16,33)) and left-aligned. It also fits at 390px with no horizontal scroll | ✅ [shot](screenshots/02a-public-hero-price.png) |

The unit tests for these files (`shikshaLockedStep`, `landingStory`, `CourseEditorPage`) pass: 42 tests.

### Findings

None.

### Follow-ups (not in scope)

- Removing the last persona also drops the "Not for you if" items, without a warning.
- Stat source links open in the same tab.

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-bar-preview.png)
![](screenshots/01b-admin-faq-limit.png)
![](screenshots/02a-public-hero-price.png)
![](screenshots/02b-public-why-stats.png)
![](screenshots/02c-public-who.png)
![](screenshots/02d-public-faq-open.png)
![](screenshots/03a-admin-cleared.png)
![](screenshots/04a-public-cleared.png)
![](screenshots/05a-mobile-price.png)

</details>
