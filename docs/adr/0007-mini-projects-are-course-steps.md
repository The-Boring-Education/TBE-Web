---
status: accepted
---

# Mini Projects are Course Steps, not Projects

A Mini Project is a Course Step: an entry in the Course's ordered `chapters` list with `type: "MINI_PROJECT"`. Its progress and Project Submission live in the learner's existing course enrollment (`UserCourse`). It isn't a Project, and it doesn't use the separate Projects product (`Project` / `UserProject`).

We chose this for four reasons:

- **One ordered list is the learning path.** Admins drop a Mini Project between any two Chapters and drag to reorder. Learners see one sidebar, one progress bar and one "Continue learning".
- **Access, progress and the certificate already work per course step.** Course Access decides OPEN or LOCKED per step, and a Paid Course's Purchase unlocks Mini Projects with no extra rule. Course completion and the certificate count required steps. Points use the step id as the Learning Item.
- **Existing ids and data keep working.** Chapters are steps with no `type`, so old courses, progress, bundles and Search Entries are untouched.
- **A Mini Project is small.** It's a brief, a checklist and a link, not a multi-section build with its own enrollment, pricing and certificate like a Project.

## Considered options

- **Link existing Projects from a course.** This reuses the Projects UI and progress, but a learner would enroll twice, pricing and access would be split across two products, the course certificate couldn't see project progress, and admins would edit in two places.
- **A separate list of Mini Projects attached "after chapter N".** This keeps Chapters pure, but it needs a second ordering scheme that breaks when chapters are reordered or deleted, and every reader would have to merge two lists.
- **A new MiniProject collection** with a unique `{ userId, stepId }` submission index. The database would enforce uniqueness, but it splits a learner's course state across two places for no gain at today's scale.

## Consequences

- `Course.chapters` keeps its name for compatibility even though it now holds every Course Step. New code and docs say "step".
- Every reader of chapters must handle `type`. A reader that ignores it treats Mini Projects as Chapters. That's safe for display, but completion goes through Course Progress, which refuses to complete a Mini Project without a submission.
- A Mini Project can't be sold, enrolled in or certified on its own. If that's ever needed, it becomes a Project.
- Project Submissions sit inside the enrollment document. A course with very many Mini Projects stays far below MongoDB's document limit, but cross-course "all my submissions" queries need an aggregation.
