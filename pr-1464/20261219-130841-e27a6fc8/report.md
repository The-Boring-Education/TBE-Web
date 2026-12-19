## 🤖 Local QA: Shiksha Paid Courses C9: Add Mini Projects and verified progress

**Verdict: ✅ Ready.** Admins add required and optional Mini Projects, a learner's submission earns 30 points once, and the certificate needs only the required steps.

|           |                                              |
| --------- | -------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c9-mini-projects` at e27a6fc |
| **Stack** | Local Mongo, API, Platform, Admin |
| **Data**  | A free published course `qa-c9-mini-projects` with 2 chapters (from "Basics of Programming with JS"), plus the 2 Mini Projects added through the admin |
| **Users** | `qa-learner@tbe.local`, `qa-other@tbe.local`, `qa-admin@tbe.local` (admin) |

### Recordings

| Admin adds Mini Projects | Learner submits and edits | Certificate | Learners & Submissions |
| --- | --- | --- | --- |
| [![a](videos/01-admin-mini-projects.gif)](videos/01-admin-mini-projects.mp4) | [![b](videos/02-learner-submit-edit.gif)](videos/02-learner-submit-edit.mp4) | [![c](videos/03-certificate.gif)](videos/03-certificate.mp4) | [![d](videos/04-admin-learners.gif)](videos/04-admin-learners.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Admin adds a required Mini Project ("Build a Todo CLI", with requirements, starter and solution) and an optional one, and moves the optional one between the chapters. The steps list shows "Mini Project" and "Optional" badges, and the course has `type: MINI_PROJECT`, `isOptional` false/true. [form](screenshots/01a-admin-required-project-form.png), [steps](screenshots/01b-admin-steps-order.png) | ✅ |
| 2 | Learner submits a GitHub link: "Done ✓", GitHub repo, Edit, See reference solution, "+30 points". Editing the links (adding a live URL) updates `submission.updatedAt`, keeps `submittedAt`, and there's still one `COMPLETE_COURSE_MINI_PROJECT` point event. [before](screenshots/02a-required-project-before.png), [submitted](screenshots/02b-required-project-submitted.png), [edited](screenshots/02c-required-project-edited.png) | ✅ |
| 3 | Submission API: logged out 401, not enrolled 403 (locked), spoofed `userId` 403, a chapter 400, a GitLab repo 400, an http live URL 400, `PATCH` on a Mini Project 400. `solutionUrl` is missing before submitting and present after. | ✅ |
| 4 | The optional Mini Project says "Optional: build it to show your skills". With it skipped, finishing both chapters completes the course (3 of 3) and shows View Certificate; one certificate exists. Before that, `POST /certificate` returned 403 "Complete all required steps first"; logged out 401; another user naming the learner's `userId` 403; asking again returns "Certificate already exists". [optional](screenshots/03a-optional-project.png), [mobile](screenshots/03b-optional-project-mobile.png), [certificate](screenshots/04a-certificate-unlocked.png) | ✅ |
| 5 | Learners & Submissions lists both learners with Free course, "3 of 3", "1 of 2" and the Repo / Live links; search narrows to one; Export CSV downloads the documented columns with the edited links. The endpoint is 403 for a non-admin. [tab](screenshots/05a-admin-learners.png), [search](screenshots/05b-admin-learners-search.png) | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The admin dialog still says "Add New Chapter" (and "Chapter Title", "Chapter Key") when the type is Mini Project.
- In the learn sidebar the Mini Project icon sits outside the row and pushes those rows to the right, so they don't line up with the chapters.
- `PATCH /user/shiksha/course` on a Mini Project answers "Only Mini Projects are completed by submitting a repository", which reads wrong for that case ("Mini Projects are completed by submitting a repository").

<details><summary>All screenshots</summary>

![](screenshots/01a-admin-required-project-form.png)
![](screenshots/01b-admin-steps-order.png)
![](screenshots/02a-required-project-before.png)
![](screenshots/02b-required-project-submitted.png)
![](screenshots/02c-required-project-edited.png)
![](screenshots/03a-optional-project.png)
![](screenshots/03b-optional-project-mobile.png)
![](screenshots/04a-certificate-unlocked.png)
![](screenshots/05a-admin-learners.png)
![](screenshots/05b-admin-learners-search.png)

</details>
