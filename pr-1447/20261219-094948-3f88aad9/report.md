## 🤖 Local QA: Shiksha Paid Courses C7: MDX step content (eval-free) with live Admin preview

**Verdict: ✅ Ready.** This is a re-run after the base resync. MDX steps still render for anyone allowed to open them. A locked MDX step shows the buy card and none of its content reaches the page or the API. A buyer gets every step with no Preview badges. Old Markdown chapters look the same as before.

|           |                                                                         |
| --------- | ----------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c7-mdx-step-content` at 3f88aad              |
| **Stack** | Local Mongo, API :3004, Platform :3000, Admin :3008                     |
| **Data**  | "QA C7 MDX course" (`qa51-c7-mdx`, ₹499): 3 Markdown chapters (step 1 free preview), MDX step 4 free preview, MDX step 5 locked; SUCCESS payment for the buyer |
| **Users** | qa51-learner@tbe.local (preview only), qa51-buyer@tbe.local (paid), qa51-admin@tbe.local |

### Recordings

| Learner: preview + locked MDX | Buyer: full access |
| ----------------------------- | ------------------ |
| [![learner](videos/01-learner-preview.gif)](videos/01-learner-preview.mp4) | [![buyer](videos/02-buyer-full-access.gif)](videos/02-buyer-full-access.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Free-preview MDX step as a learner: the heading, Pro tip callout, lazy youtube-nocookie video and checklist all render; steps 1 and 4 show a Preview badge, locked steps show a lock | ✅ [shot](screenshots/01-mdx-preview-step.png) |
| 2 | Locked MDX step as a learner: shows "QA locked MDX is locked" with ₹499 and Buy now. "PAID-ONLY-TEXT" is missing from both the page HTML and the API (`hasFullAccess:false`, 3 locked ids, only the preview MDX compiled) | ✅ [shot](screenshots/02-locked-mdx-step.png) |
| 3 | Locked MDX step as the buyer: the WARNING callout with the paid text renders, with no Preview badges and no locks (`hasFullAccess:true`) | ✅ [shot](screenshots/03-buyer-locked-mdx-open.png) |
| 4 | Old Markdown chapter: the YouTube embed and nested lists render as before | ✅ [shot](screenshots/04-old-markdown-chapter.png) |
| 5 | Phone size, 390: the MDX step fits with no sideways scroll (scrollWidth 390) | ✅ [shot](screenshots/05-mdx-step-mobile.png) |

API checks: logged-out and not-enrolled viewers get no step content. A spoofed `?userId=` leaks nothing. `POST /admin/shiksha/compile` as the learner returns 403. The Admin editor's snippet-order regression test (from 3b0060d) still passes after the merge.

### Findings

None in this run. The earlier fix, 3b0060d (a second snippet jumped above the step's heading), is still in place.

### Follow-ups (not in scope)

- The ₹499 course's landing page shows a "100% Free Course" badge.
- `qa-db.cjs user --admin` doesn't set `adminusers.isActive`.

<details><summary>All screenshots</summary>

![](screenshots/01-mdx-preview-step.png)
![](screenshots/02-locked-mdx-step.png)
![](screenshots/03-buyer-locked-mdx-open.png)
![](screenshots/04-old-markdown-chapter.png)
![](screenshots/05-mdx-step-mobile.png)

</details>
