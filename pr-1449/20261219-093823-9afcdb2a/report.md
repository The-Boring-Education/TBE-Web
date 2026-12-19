## 🤖 Local QA: Shiksha Paid Courses C8: Quiz and Playground in MDX

**Verdict: ✅ Ready.** After the sync, the Quiz and Playground still compile, render, run and save. The new Admin change works: each inserted snippet now lands after the one before it, and the caret moves to the end of it.

|           |                                                                                   |
| --------- | --------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c8-quiz-playground` at 9afcdb2 (synced with the earlier slices and analytics since the last QA at 01612b94) |
| **Stack** | Local Mongo, API, Platform, Admin                                                  |
| **Data**  | QA course `qa-c8-quiz-playground` (free, published). Step 1 is MDX with a 2-question Quiz and a 2-file React Playground, step 2 is markdown, step 3 was written in Admin |
| **Users** | `qa-learner@tbe.local` (enrolled from the course page), `qa-admin@tbe.local` (admin) |

### Recordings

| Learner: quiz and playground | Admin: snippets in order, save |
| ---------------------------- | ------------------------------ |
| [![learner](videos/1-learner-quiz-playground.gif)](videos/1-learner-quiz-playground.mp4) | [![admin](videos/2-admin-snippets.gif)](videos/2-admin-snippets.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin editor (new in this push). I typed "Intro line.", then clicked Quiz, then Playground. They went in that order and the caret ended after the Playground. With the caret between the Quiz and the Playground, Callout went in at that spot and the caret moved past it. The preview rendered all three. Add Chapter saved step 3 as MDX in Mongo in the same order: Intro, Quiz, Callout, Playground ([editor](screenshots/8-admin-snippets-in-order.png)) | ✅ |
| 2 | Learn page quiz. A picked option keeps a neutral dark outline (`rgb(15, 23, 42)`). A wrong answer shows "Not quite.", the explanation and "Right answer: A value and a setter". Try again, then the right answer, shows "Correct!" ([picked](screenshots/1-quiz-picked-neutral.png), [wrong](screenshots/2-quiz-wrong.png), [right](screenshots/3-quiz-correct.png)) | ✅ |
| 3 | Playground. Sandpack loads when scrolled to, in one `2-19-8-sandpack.codesandbox.io` iframe. Editing App.js updates the preview, and the CSS file applies. Reset brings back the seeded code. The CSP still has `frame-src https://*.codesandbox.io` and `form-action https://codesandbox.io`, and there were no console errors. Mark As Completed sets step 1 `isCompleted: true` in `usercourses` ([edited](screenshots/4-playground-edited.png), [reset](screenshots/5-playground-reset.png)) | ✅ |
| 4 | API. `POST /admin/shiksha/compile` gives 401 logged out, 403 for a learner and 200 for an admin. `<Quizz />` gives "Unknown component" at line 1, and a question with 1 option gives "needs 2 to 6 options" at line 2. Logged out, the course read returns no `content` or `compiled`. Enrolled, step 1 comes back `compiled.ok: true`, with Quiz and Playground nodes | ✅ |
| 5 | Mobile 390px: the quiz and the stacked playground fit, with no sideways scroll (`scrollWidth` 390) ([quiz](screenshots/6-quiz-mobile.png), [playground](screenshots/7-playground-mobile.png)) | ✅ |

The C8 unit tests pass on this head: `quizPlayground`, `stepContent` and the editor tests.

### Follow-ups (not in scope)

- On mobile, the learn page's floating "Chapters (2)" button covers part of Q1's "Check answer". The button belongs to the existing learn page, not to C8.
- Two snippets inserted one after the other are separated by 3 newlines instead of 2. This is cosmetic, and both MDX and the preview ignore it.

<details><summary>All screenshots</summary>

![](screenshots/1-quiz-picked-neutral.png)
![](screenshots/2-quiz-wrong.png)
![](screenshots/3-quiz-correct.png)
![](screenshots/4-playground-edited.png)
![](screenshots/5-playground-reset.png)
![](screenshots/6-quiz-mobile.png)
![](screenshots/7-playground-mobile.png)
![](screenshots/8-admin-snippets-in-order.png)

</details>
