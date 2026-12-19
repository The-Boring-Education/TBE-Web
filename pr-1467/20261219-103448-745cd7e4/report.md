## 🤖 Local QA: Shiksha Paid Courses C12: Add editable landing story sections

**Verdict: ✅ Ready.** Admin fills stats, a persona, a testimonial and an FAQ; the public landing shows them in order with the chart, its text summary and FAQPage JSON-LD, and cleared sections disappear along with their schema.

|           |                                                              |
| --------- | ------------------------------------------------------------ |
| **Build** | `feat/shiksha-paid-courses/c12-landing-story` at 745cd7e     |
| **Stack** | Local Mongo, API, Platform, Admin                            |
| **Data**  | `qa-c12-story`, a clone of Basics of Programming with JS     |
| **Users** | `qa-admin57@tbe.local` (admin), `qa-learner57@tbe.local`, logged-out visitor |

### Recordings

| Admin fills the story | Public landing | Admin clears FAQ and persona | Public landing after |
| --- | --- | --- | --- |
| [![a](videos/01-admin-story.gif)](videos/01-admin-story.mp4) | [![b](videos/02-public-landing.gif)](videos/02-public-landing.mp4) | [![c](videos/03-clear-sections.gif)](videos/03-clear-sections.mp4) | [![d](videos/04-public-cleared.gif)](videos/04-public-cleared.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin adds a counter stat and a bar stat (2022 → 2025); each gets a live themed preview, save writes both to `landing.why.stats` | ✅ [shot](screenshots/01b-admin-bar-preview.png) |
| 2 | A 601-character FAQ answer shows `601/600`, save is blocked with `faq.0.a`, nothing written; the API also returns 400 for it, 403 for a learner, 401 logged out | ✅ [shot](screenshots/01d-admin-faq-limit.png) |
| 3 | Public landing: hero › why › who › curriculum › testimonials › FAQ › CTA, outcomes (empty) not rendered; bar chart labelled "Frontend job openings in India went from 12k in 2022 to 48k in 2025", source linked | ✅ [shot](screenshots/02a-public-why-stats.png) |
| 4 | Persona with the Code icon and "Not for you if…" list; FAQ opens with Enter, `FAQPage` JSON-LD in the SSR HTML | ✅ [shot](screenshots/02d-public-faq-open.png) |
| 5 | Removing the FAQ and the persona saves `faq: []` and drops `who`; the landing no longer shows either section and the `FAQPage` JSON-LD is gone | ✅ [shot](screenshots/04a-public-cleared.png) |
| 6 | 390px: chart fits, no horizontal scroll | ✅ [shot](screenshots/05a-mobile-chart.png) |

### Findings

None.

### Follow-ups (not in scope)

- Removing the last persona also drops the "Not for you if" items with no warning (the list is hidden once `who` is gone).
- Stat source links open in the same tab (no `target="_blank" rel="noopener"`).

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-stats-preview.png)
![](screenshots/01b-admin-bar-preview.png)
![](screenshots/01c-admin-saved.png)
![](screenshots/01d-admin-faq-limit.png)
![](screenshots/02a-public-why-stats.png)
![](screenshots/02b-public-who.png)
![](screenshots/02c-public-faq.png)
![](screenshots/02d-public-faq-open.png)
![](screenshots/03a-admin-cleared.png)
![](screenshots/04a-public-cleared.png)
![](screenshots/04b-public-no-faq.png)
![](screenshots/05a-mobile-chart.png)

</details>
