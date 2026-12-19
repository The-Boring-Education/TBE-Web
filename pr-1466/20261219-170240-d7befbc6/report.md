## 🤖 Local QA: Shiksha Paid Courses C11: Build the themed course landing page

**Verdict: ✅ Ready.** After the merge of C1–C10 and development (d7befbc), the theme, hero, draft preview, static page, each viewer's button, Buy to checkout and hero revalidation all work. The landing price fix from d5425cdc still holds.

|           |                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c11-landing-template` at d7befbc (merge of earlier slices + development) |
| **Stack** | Local Mongo, API, Platform, Admin, with `COURSE_REVALIDATE_SECRET` set on API and Platform             |
| **Data**  | QA C11 Backend Course `qa-c11-paid` (₹499, was ₹999), cloned from Zero to One Backend: 5 steps, 2 Preview, Midnight theme |
| **Users** | qa-admin, qa-visitor (not enrolled), qa-enrolled (enrolled, not paid), qa-paid (enrolled + paid)  |

### Recordings

| Admin theme, hero and draft preview | Button per viewer |
| ----------------------------------- | ----------------- |
| [![a](videos/01-admin-landing-preview.gif)](videos/01-admin-landing-preview.mp4) | [![b](videos/02-viewer-buttons.gif)](videos/02-viewer-buttons.mp4) |
| **Buy from the landing to checkout** | **Hero edit reaches the public page** |
| [![c](videos/03-buy-to-checkout.gif)](videos/03-buy-to-checkout.mp4) | [![d](videos/04-hero-edit-revalidate.gif)](videos/04-hero-edit-revalidate.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin Landing tab: the Midnight theme, tagline, highlight and hero image save to the course (`theme: midnight`, `landing.hero`, `contentVersion` bumped). Preview as learner on the DRAFT course shows the "Preview, not published" banner and `noindex, nofollow`, and a locked step opens on the learn page. The public URL stays 404 while the course is a draft | ✅ |
| 2 | After publish the public page is static (`gsp`): its props hold 5 steps with no `content`, no step text appears in the HTML, and the JSON-LD offer is ₹499 INR | ✅ |
| 3 | Button per viewer: logged out → Enroll free to preview + Buy, both to login with redirect; not enrolled → Enroll free to preview + Buy ₹499 to checkout; enrolled → Buy ₹499; paid → Continue learning to step 1 | ✅ |
| 4 | Buy ₹499 from the landing (enrolled learner) opens checkout for this course: course price ₹499, gateway charges ₹11.78, total ₹510.78. Not paid, and no payment row was written | ✅ |
| 5 | Changing the tagline in Admin makes the API call `/api/revalidate-course` (200), and the public page shows the new tagline. The endpoint answers 401 with no secret or a wrong one, and 200 with the right one | ✅ |
| 6 | The price is readable on Midnight at desktop width and at 390px | ✅ |

### Follow-ups (not in scope)

- Code scanning flags `js/sql-injection` in `apps/api/src/lib/database/queries/shiksha.ts` and an unvalidated redirect in `apps/platform/src/pages/checkout.tsx`. Both come from earlier slices merged into this branch, not from C11. QA looked only at the line 848 query, which casts with `String(slug)` and checks `ObjectId.isValid`, so it looks like a false positive. The other lines weren't checked.
- Admin shows the hero URL error as `hero.heroImageUrl: Use an HTTPS URL` above Save, with the internal path, instead of under the field.
- Existing courses have no step `key`, so changing their status fails until the key backfill runs. That comes from an earlier slice.
- Checkout titles the product "Course" instead of the course name. That's the checkout's own product label, not something C11 changed.
- Local dev can't show the 10-minute static cache, and mobile Lighthouse scores aren't recorded yet.

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-landing-saved.png)
![](screenshots/01b-preview-draft.png)
![](screenshots/01c-preview-locked-step.png)
![](screenshots/02a-logged-out.png)
![](screenshots/02-visitor.png)
![](screenshots/02-enrolled.png)
![](screenshots/02-paid.png)
![](screenshots/03a-checkout-from-landing.png)
![](screenshots/04-admin-tagline-saved.png)
![](screenshots/04a-public-after-hero-edit.png)
![](screenshots/05-mobile.png)

</details>
