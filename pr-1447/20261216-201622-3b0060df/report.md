## 🤖 Local QA: Shiksha Paid Courses C7: MDX step content (eval-free) with live Admin preview

**Verdict: ⚠️ Ready after 1 fix.** MDX steps preview, save, refuse bad components and render for learners without leaking locked steps; inserting a second snippet jumped to the top of the step, fixed in 3b0060d.

|           |                                                                 |
| --------- | --------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c7-mdx-step-content` at 44bb8be → 3b0060d |
| **Stack** | Local Mongo, API, Platform, Admin                               |
| **Data**  | Two QA ₹499 courses cloned from "Basics of Programming with JS" (one Published, one Draft) |
| **Users** | `automate5-admin@tbe.local` (admin), `automate5-learner@tbe.local` (learner) |

### Recordings

| Admin: write an MDX step | Learner: open it on Platform |
| ------------------------ | ---------------------------- |
| [![admin](videos/01-admin-mdx-editor.gif)](videos/01-admin-mdx-editor.mp4) | [![learner](videos/02-learner-mdx-step.gif)](videos/02-learner-mdx-step.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin snippets and live preview: Callout then Video go in order and the preview shows both | ✅ after fix |
| 2 | `<Quizz />` shows "Line 11: Unknown component <Quizz>…" inline, Save gets the same 400 and nothing is stored | ✅ |
| 3 | Free Preview MDX step on the learn page: heading, callout, `youtube-nocookie.com` lazy embed; fine at 390px | ✅ |
| 4 | Old Markdown chapter renders with today's renderer (link → embed, lists, bold) | ✅ |
| 5 | Draft course step: edited from Admin and saved (MDX kept); API refuses breaking it, delete works | ✅ |
| 6 | Locked MDX step: no content or `compiled` from `/shiksha/:id`, `/shiksha?slug=`, `/shiksha`, SSR pages; logged out gets none | ✅ |
| 7 | Compile route: 401 logged out, 403 learner; `{…}`, `<script>` refused with line; `javascript:` href and `http:` image dropped | ✅ |

### Findings (fixed in 3b0060d)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Low | Clicking Callout then Video put the Video above the step's heading: the browser moved the caret when the controlled value changed | Editor puts the caret and focus right after each inserted snippet | `unit/admin/StepContentEditor.test.tsx` "inserts each next snippet after the one before it" (red without the fix) |

| Before | After |
| ------ | ----- |
| ![](screenshots/01a-snippets-before-fix.png) | ![](screenshots/01b-snippets-after-fix.png) |

### Follow-ups (not in scope)

- The ₹499 QA course's landing page still shows a "100% Free Course" badge.
- `qa-db.cjs user --admin` doesn't set `isActive: true`, so the API's admin check ignores the new admin until it's set.

<details><summary>All screenshots</summary>

![](screenshots/01a-snippets-before-fix.png)
![](screenshots/01b-snippets-after-fix.png)
![](screenshots/02-quizz-save-refused.png)
![](screenshots/03b-learn-mdx-step.png)
![](screenshots/04-old-markdown-chapter.png)
![](screenshots/05-draft-step-edit.png)
![](screenshots/06-mdx-step-mobile.png)

</details>
