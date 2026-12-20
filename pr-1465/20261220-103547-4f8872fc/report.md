## 🤖 Local QA: Shiksha Paid Courses C13: Show what learners will build

**Verdict: ✅ Ready.** This build (4f8872f) merges development (C4 to C12) into the branch. The project cards still follow step order and show only the title, position, duration and badge. Nothing from a locked brief reaches the page, either logged out or signed in. The red CI checks are not from the code: GitHub never started those jobs because the account is locked over billing ("The job was not started because your account is locked due to a billing issue"). Run locally, the landing tests pass.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c13-landing-projects` at 4f8872f |
| **Stack** | Local Mongo, API, Platform |
| **Data**  | Seeded `qa-c13-projects` (₹499, compare-at ₹999; 4 chapters and 3 Mini Projects: a required 90-min free preview, an optional 45-min one, and a required one with no duration; each project has `QA_SECRET_*` brief, requirements, starter and solution URLs) and `qa-c13-plain` (free, 3 chapters, no projects) |
| **Users** | `qa-learner-107@tbe.local` (signed in, not enrolled), plus logged-out curl of SSR HTML and API |

### Recordings

| Course with projects | Course without projects |
| --- | --- |
| [video](videos/01-projects-landing.webm) | [video](videos/02-plain-landing.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | "What you'll build": "Build 3 projects you can show on GitHub", After chapter 2 / 3 / 4 in step order, Required / Optional / Required, 90 min / 45 min / none, between the hero and the curriculum ([shot](screenshots/02-what-youll-build.png)) | ✅ |
| 2 | No locked detail: logged-out `/api/v1/shiksha?slug=`, the learner's `/api/v1/shiksha/<id>` (the landing's client refetch), SSR HTML and the rendered DOM have no `QA_SECRET_*` content, requirements, starter or solution URL, the free-preview project included ([shot](screenshots/03-curriculum-no-locked-detail.png)) | ✅ |
| 3 | Course without Mini Projects has no section, page goes hero → Curriculum → CTA ([shot](screenshots/04-no-projects-course.png)) | ✅ |
| 4 | Themed hero price after the development merge: ₹499 with struck ₹999, left-aligned with Enroll free to preview / Buy ₹499 ([shot](screenshots/01-hero-price.png)) | ✅ |
| 5 | Mobile 390px: cards stack in one column, no horizontal scroll (scrollWidth 390) ([shot](screenshots/05-build-mobile.png)) | ✅ |

Tests (CI couldn't run them): `vitest run shikshaLanding courseLanding.test landing.integration landingStory CourseEditorPage shikshaFinish shikshaLockedStep`, 7 files, 77 tests passed locally.

Data: no `usercourses` or `payments` rows for the QA learner (viewing writes nothing).

### Findings

None in the code. CI is red only because GitHub Actions is locked over billing. It needs a re-run once billing is fixed.

### Follow-ups (not in scope)

- On the free `qa-c13-plain` course, every curriculum row shows a lock icon for a learner who isn't enrolled. That comes from the curriculum section, not this PR.

<details><summary>All screenshots</summary>

![](screenshots/01-hero-price.png)
![](screenshots/02-what-youll-build.png)
![](screenshots/03-curriculum-no-locked-detail.png)
![](screenshots/04-no-projects-course.png)
![](screenshots/05-build-mobile.png)

</details>
