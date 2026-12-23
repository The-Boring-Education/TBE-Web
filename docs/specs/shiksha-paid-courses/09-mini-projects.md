# C9: Mini Projects

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 23, 24, 25, 26, 27, 28, 37 (required/optional), 43

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md) · Decision: [ADR 0007](../../adr/0007-mini-projects-are-course-steps.md)

## What to build

Admins put Mini Projects between Chapters. Learners build them and submit a link, and admins see what learners built.

- **Step type** `MINI_PROJECT`, with `requirements`, `starterRepoUrl` and `solutionUrl`. For a Mini Project, `isOptional` defaults to `true` ([§3](./00-contracts.md#3-course-step-fields)). Course Access redacts the Mini Project fields on Locked Steps, and sends `solutionUrl` only after a submission ([§5](./00-contracts.md#5-course-access)).
- **Course Progress module** ([§6](./00-contracts.md#6-course-progress)): `completeStep`, `submitMiniProject` and `getCourseProgress`.
  - Course completion and the certificate need only the required steps.
  - **Certificate issuance is server-verified** for `SHIKSHA`: `POST /api/v1/certificate` takes the viewer from the token (never `userId` in the body) and issues only when `isCourseComplete` ([§6](./00-contracts.md#6-course-progress)). Today it trusts the body and never checks completion. Other certificate types are unchanged.
  - `PATCH /user/shiksha/course` refuses a Mini Project with `400`. Mini Projects are done by submitting.
  - `PUT /api/v1/user/shiksha/course/submission` ([§11](./00-contracts.md#11-api)) records a submission. The repo URL must be `https://github.com/<owner>/<repo>`; the live URL is optional `https:`.
  - The course read includes each Mini Project's `submission` for the viewer, plus `progress: { completedRequired, totalRequired, projectsBuilt, projectsTotal }`.
- **Points:** `COMPLETE_COURSE_MINI_PROJECT` is worth 30 and is a BASE action ([§12](./00-contracts.md#12-points)). It's awarded on the first submission only.
- **Learn page:**
  - A Mini Project step shows a "Mini Project" badge, the brief (rendered with Step Content), the requirements as a checklist (ticks are local only), "Use the starter repo", and a submission form.
  - After submitting it shows the submitted links with Edit, "Done ✓" and "See reference solution" when one exists.
  - Optional Mini Projects say "Optional: build it to show your skills". Skipping one never blocks the certificate.
  - The sidebar marks Mini Projects with their own icon.
- **Admin:**
  - The step form gets a type toggle (Chapter / Mini Project). Mini Project fields: brief (the MDX editor), requirements list, starter repo, solution and a required toggle.
  - **Learners & Submissions tab:** `GET /api/v1/admin/shiksha/[courseId]/learners` shows each learner's name, email, enrolled date, Full Access reason (Purchase, enrolled while free or none), required steps done, Projects Built, and their submission links per Mini Project. It's searchable and exports CSV.

### Tests to write

1. Unit, `getCourseProgress`: optional Mini Projects don't block completion, required ones do, and `projectsBuilt`/`projectsTotal` count correctly.
2. Integration: submitting a Mini Project records it, awards 30 points once and marks it done. Editing the links updates `updatedAt`, keeps `submittedAt` and awards nothing more.
3. Integration: submitting on a Locked Step returns `403`. Submitting on a Chapter, or completing a Mini Project via `PATCH`, returns `400`. A non-GitHub repo URL returns `400`.
4. Integration: completing every required step (with optional Mini Projects skipped) issues the certificate once.
5. Integration: a SHIKSHA certificate request before completion returns `403`. A request whose body names another `userId` issues nothing for that user. Logged out returns `401`.
6. Integration: `solutionUrl` is absent before submitting and present after it. The Mini Project fields are absent on a Locked Step.
7. Integration: the learners endpoint is admin-only and returns submissions and Full Access reasons. The CSV has the documented columns.
8. Unit (Platform): the Mini Project step renders the brief, checklist and form. After submit it shows the links, Edit and the solution link.
9. Unit (Admin): the step form shows the Mini Project fields when the type is Mini Project, and the Learners tab renders submissions.

## Acceptance criteria

- [ ] Admins can add required or optional Mini Projects anywhere in the step order.
- [ ] Learners finish a Mini Project by submitting a GitHub link, can edit it, and earn 30 points once.
- [ ] Certificates need only required steps, and can't be issued early or for someone else.
- [ ] Admins see every learner's progress and submissions, and can export them.
- [ ] Tests 1–9 pass.

## Blocked by

- [C1](./01-course-access.md)
- [C2](./02-course-editor.md)
- [C7](./07-mdx-step-content.md): the brief uses the MDX editor and Step Content renderer.
