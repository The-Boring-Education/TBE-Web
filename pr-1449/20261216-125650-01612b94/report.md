## 🤖 Local QA: Shiksha Paid Courses C8: Quiz and Playground in MDX

**Verdict: ⚠️ Ready after 1 fix.** Quiz and Playground compile, save, render and run end to end. A picked quiz option looked like a wrong answer before it was checked, so I fixed that in 01612b94.

|           |                                                                                   |
| --------- | --------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c8-quiz-playground` at 02899a4, then 01612b94           |
| **Stack** | Local Mongo, API, Platform, Admin                                                  |
| **Data**  | QA course `qa-c8-quiz-playground` (free, 2 steps). Step 1 seeded as MDX with a 2-question Quiz and a 2-file React Playground. Step 2 written in Admin |
| **Users** | `qa-learner@tbe.local` (enrolled from the course page), `qa-admin@tbe.local` (admin) |

### Recordings

| Quiz: wrong, try again, right | Playground: load, edit, reset | Admin: snippets, errors, save | Quiz after the fix |
| ----------------------------- | ----------------------------- | ----------------------------- | ------------------ |
| [![quiz](videos/01-quiz.gif)](videos/01-quiz.mp4) | [![playground](videos/02-playground.gif)](videos/02-playground.mp4) | [![admin](videos/03-admin-editor.gif)](videos/03-admin-editor.mp4) | [![after](videos/04-quiz-after-fix.gif)](videos/04-quiz-after-fix.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin editor: Quiz and Playground snippets insert and the preview renders both; `<Quizz>` shows "Line 3: Unknown component", `answer="9"` shows "Line 4: … must be between 1 and 3"; saving that is refused with a 400 and the step in Mongo doesn't change; the good version saves as MDX ([preview](screenshots/04b-admin-playground-preview.png), [error](screenshots/04d-admin-answer9-error.png), [refused save](screenshots/04e-admin-bad-save.png)) | ✅ |
| 2 | Compiler via `POST /admin/shiksha/compile`: 401 logged out, 403 for a learner; 24 cases (Question outside Quiz, 1 option, answer 0/b, missing text, `{…}` props, inline Quiz, Playground without template, bad template, no `file=`, relative path, duplicate files, prose inside) each give the right message with a line | ✅ |
| 3 | Learn page quiz: wrong → "Not quite.", the explanation and "Right answer: A value and a setter" → Try again → right → "Correct!"; a question with no explanation still says right/wrong; nothing written to Mongo ([wrong](screenshots/01b-quiz-wrong.png), [right](screenshots/01c-quiz-right.png)) | ✅ |
| 4 | Quiz option picked but not checked: red border and pink tint, the same as a wrong answer. Fixed, now a neutral dark outline ([before](screenshots/05a-quiz-chosen-before-fix.png), [after](screenshots/05a-quiz-chosen-after-fix.png)) | ✅ after fix |
| 5 | Playground: read-only files with Copy until scrolled to, then Sandpack (one `*-sandpack.codesandbox.io` iframe); editing App.js updates the preview, Reset restores it; CSP has `frame-src https://*.codesandbox.io` and `form-action https://codesandbox.io`, no CSP errors in the console ([loaded](screenshots/02a-playground-loaded.png), [edited](screenshots/02b-playground-edited.png), [reset](screenshots/02c-playground-reset.png)) | ✅ |
| 6 | Mobile 390px: quiz and stacked playground, no horizontal scroll ([quiz](screenshots/03a-quiz-mobile.png), [playground](screenshots/03b-playground-mobile.png)) | ✅ |
| 7 | Access: logged out, `GET /shiksha?slug=…` returns neither `content` nor `compiled` for either step | ✅ |

### Findings (fixed in 01612b94)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | Low (UX) | On Platform `primary` is `#FF5757`, so a picked option got a red border and a pink tint before Check answer, almost the same as the wrong-answer state | Chosen option uses `border-slate-900 bg-slate-50` (dark: `slate-100` / `slate-800`) until it's checked | `quizPlayground.test.tsx`: "doesn't colour a chosen option like a result until it's checked" (fails without the fix) |

| Before | After |
| ------ | ----- |
| ![](screenshots/05a-quiz-chosen-before-fix.png) | ![](screenshots/05a-quiz-chosen-after-fix.png) |

### Follow-ups (not in scope)

- Admin can't save a step that has no `key` ("Chapter key is required") and the key field is disabled. No step in the local copy of real data has a key, so editing an existing step there may be blocked. The check dates from 0b82ae94, before this PR.
- I didn't click "Open Sandbox": it opens codesandbox.io, outside this run. Its link is `https://codesandbox.io/api/v1/sandboxes/define?parameters=…` with `target=_blank`.

<details><summary>All screenshots</summary>

![](screenshots/01a-quiz-fresh.png)
![](screenshots/01b-quiz-wrong.png)
![](screenshots/01c-quiz-right.png)
![](screenshots/01d-quiz-q2-no-explanation.png)
![](screenshots/02a-playground-loaded.png)
![](screenshots/02b-playground-edited.png)
![](screenshots/02c-playground-reset.png)
![](screenshots/03a-quiz-mobile.png)
![](screenshots/03b-playground-mobile.png)
![](screenshots/04a-admin-quiz-preview.png)
![](screenshots/04b-admin-playground-preview.png)
![](screenshots/04c-admin-quizz-error.png)
![](screenshots/04d-admin-answer9-error.png)
![](screenshots/04e-admin-bad-save.png)
![](screenshots/05a-quiz-chosen-before-fix.png)
![](screenshots/05a-quiz-chosen-after-fix.png)
![](screenshots/05b-quiz-wrong-after-fix.png)

</details>
