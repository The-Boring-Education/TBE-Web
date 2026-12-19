## 🤖 Local QA: Shiksha Paid Courses C13: Show what learners will build

**Verdict: ✅ Ready.** Project cards come from the curriculum in step order, show only title, position, duration and badge, and nothing from a locked brief reaches the page.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c13-landing-projects` at c11a84d |
| **Stack** | Local Mongo, API, Platform |
| **Data**  | Seeded `qa-c13-projects` (paid, 4 chapters + 3 Mini Projects: required 90 min free preview, optional 45 min, required no duration; every project has `QA_SECRET_*` brief, requirements, starter and solution URLs) and `qa-c13-plain` (3 chapters, no projects) |
| **Users** | Logged out (the landing is built from the logged-out view) |

### Recordings

| Course with projects | Course without projects |
| --- | --- |
| [video](videos/01-projects-landing.webm) | [video](videos/02-plain-landing.webm) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | "What you'll build" on a course with Mini Projects: "Build 3 projects you can show on GitHub", cards After chapter 2 / 3 / 4 in step order, Required / Optional / Required, 90 min / 45 min / none, between the hero and the curriculum ([shot](screenshots/01-what-youll-build.png)) | ✅ |
| 2 | No locked detail: `/api/v1/shiksha?slug=` logged out, SSR HTML and `__NEXT_DATA__` have no `QA_SECRET_*` content, requirements, starter or solution URL, including the free-preview project; no GitHub links in the DOM ([shot](screenshots/02-curriculum-no-locked-detail.png)) | ✅ |
| 3 | Course without Mini Projects has no "What you'll build" section, goes straight to Curriculum ([shot](screenshots/03-no-projects-course.png)) | ✅ |
| 4 | Mobile 390px: cards stack in one column, no horizontal scroll (scrollWidth 390) ([shot](screenshots/04-build-mobile.png)) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- On the free `qa-c13-plain` course, logged out, every curriculum row shows a lock icon. Comes from the curriculum, not this PR.

<details><summary>All screenshots</summary>

![](screenshots/01-what-youll-build.png)
![](screenshots/02-curriculum-no-locked-detail.png)
![](screenshots/03-no-projects-course.png)
![](screenshots/04-build-mobile.png)

</details>
