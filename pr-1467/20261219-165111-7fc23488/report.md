## 🤖 Local QA: Shiksha Paid Courses C12: Add editable landing story sections

**Verdict: ✅ Ready.** 7fc2348 merges C11 and the development changes (payment gateway fee, checkout summary, and others) into the stack. It doesn't touch the C12 landing files. The story sections still save, show and clear on the public landing as before, and buying from the landing leads to a checkout with the new gateway fee row.

|           |                                                                     |
| --------- | ------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c12-landing-story` at 7fc2348            |
| **Stack** | Local Mongo, API, Platform, Admin                                   |
| **Data**  | `qa-c12-story-82`: a clone of Basics of Programming with JS, Midnight theme, ₹999 (was ₹1,999) |
| **Users** | `qa-admin82@tbe.local` (admin), `qa-learner82@tbe.local`, a logged-out visitor |

### Recordings

| Admin fills the story | Public landing | Admin clears FAQ and persona | Public landing after | Buy → checkout |
| --- | --- | --- | --- | --- |
| [![a](videos/01-admin-story.gif)](videos/01-admin-story.mp4) | [![b](videos/02-public-landing.gif)](videos/02-public-landing.mp4) | [![c](videos/03-clear-sections.gif)](videos/03-clear-sections.mp4) | [![d](videos/04-public-cleared.gif)](videos/04-public-cleared.mp4) | [![e](videos/05-checkout-fee.gif)](videos/05-checkout-fee.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | In Admin, I added a counter stat and a bar stat (2022 → 2025, 12 → 48), a persona with the Code icon, a "Not for you if" item and an FAQ. They save to `landing` with the series and `chart: BAR` | ✅ [shot](screenshots/01a-admin-bar-preview.png) |
| 2 | A 601-character FAQ answer shows `601/600`, the save stops on `faq.0.a: String must contain at most 600 character(s)`, and the stored answer is unchanged. The API returns 400 for an admin, 403 for a learner and 401 when logged out | ✅ [shot](screenshots/01b-admin-faq-limit.png) |
| 3 | The public landing shows the chart, with the label "Frontend job openings in India went from 12k in 2022 to 48k in 2025", then the persona and the FAQ, which opens with Enter (`aria-expanded` goes true). The SSR HTML has `FAQPage` JSON-LD, and the Midnight price is rgb(243,246,255) on rgb(11,16,33) | ✅ [shot](screenshots/02b-public-why-stats.png) |
| 4 | Removing the FAQ and the persona saves `faq: []` and drops `who`. The landing goes from the stats straight to the curriculum, and the `FAQPage` JSON-LD is gone | ✅ [shot](screenshots/04a-public-cleared.png) |
| 5 | As a logged-in learner, "Buy ₹999" on the landing opens checkout with Course price ₹999, Payment gateway charges (incl. GST) ₹23.58 and Total due ₹1,022.58 (999 × 2% × 1.18). I didn't pay | ✅ [shot](screenshots/05a-checkout-fee.png) |

The unit tests `shikshaLockedStep`, `landingStory`, `CourseEditorPage`, `gatewayFee` and `checkoutOrderSummaryGatewayFee` pass: 48 tests. The failing CI "Build Summary" and "Test Summary" come from runs that were cancelled because a newer run superseded them. That newer run is still pending.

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
![](screenshots/05a-checkout-fee.png)

</details>
