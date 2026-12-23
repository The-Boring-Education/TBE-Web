# C1: Lock paid content (Course Access and Free Preview)

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 14, 15, 19, 37 (Free Preview), 46

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md) · PRD: [shiksha-paid-courses.md](../../prd/shiksha-paid-courses.md)

## What to build

Make paid course content safe, and give Paid Courses a taster, before anything is sold. This slice fixes three holes that exist on `development` today:

- `GET /api/v1/shiksha/[courseId]` (and the slug read) returns every chapter's full `content` to anyone, logged in or not.
- `POST /api/v1/user/shiksha/enroll` ignores price, and the learn page shows every chapter to any enrolled learner.
- `PUT /api/v1/shiksha/[courseId]` has no admin guard (only `PATCH` and `DELETE` do), so anyone can change any course, including its price. **Ship this guard first, as a hotfix if possible.**

End to end:

- **Course Access module** ([§5](./00-contracts.md#5-course-access)): `decideCourseAccess`, `redactCourseForViewer` and `loadCourseForViewer`. Every course read in the API goes through it: both public reads, the user course reads and the data `getCoursePageProps` uses. The viewer comes from the verified token (`getOptionalUserId`; if #1412 hasn't merged yet, add it with #1412's signature so the merge is trivial).
- **Paid rule:** `isPaidCourse` in `@tbe/utils` ([§1](./00-contracts.md#1-names)). On every course save, `isPremium` is derived from it ([§2](./00-contracts.md#2-course-fields)).
- **Free Preview:** the step field `isFreePreview` ([§3](./00-contracts.md#3-course-step-fields)). It's accepted on step create and update. When a course is created, its first Chapter defaults to Free Preview. The current Admin chapter modal gets a "Free Preview" toggle; C2 moves it into the editor.
- **Course writes:** `PUT /api/v1/shiksha/[courseId]` becomes admin-only, like `PATCH` and `DELETE` ([§11](./00-contracts.md#11-api)).
- **Enrollment:** enrolling sets `enrolledWhileFree` ([§4](./00-contracts.md#4-enrollment-fields)). Enrolling in a Paid Course is allowed and free. An enrollment **without** the field (every enrollment made before this slice) counts as `true`, so no existing learner loses anything when this ships, even before C3's backfill runs.
- **Progress:** `PATCH /user/shiksha/course` refuses a Locked Step with `403`.
- **Learn page:**
  - A Locked Step shows a **Locked Step card**: its title, the price (with the crossed-out price if set), "Unlock the full course" and a **Buy** button linking to Platform checkout, `buildCheckoutUrl({ productType: "SHIKSHA", productId: courseId, next: <this step's learn URL> })`.
  - Before #1412 merges, Buy uses today's checkout link format.
  - The sidebar shows a lock icon on Locked Steps and a "Preview" badge on Free Preview steps.
- **Course page (today's landing):** shows "Free" or the price. For Paid Courses, the Enroll button reads "Enroll free to preview" when the learner isn't enrolled.
- **Site Search:** chapter Search Entries take `isPremium` from `isPaidCourse`. They never include the body of a step that isn't Free Preview (titles only, as today for premium content).

### Tests to write

The shared fixtures in [§15](./00-contracts.md#15-test-helpers) are created here.

1. Unit, `decideCourseAccess`: a table of viewer (logged out / not enrolled / enrolled / Owner / enrolledWhileFree / admin) × course (Free / Paid) × step (preview / not) gives the expected `StepAccess` and `fullAccessReason`.
2. Unit, `redactCourseForViewer`: a LOCKED step has no `content`, `requirements`, `starterRepoUrl` or `solutionUrl`, and keeps `_id`, `key`, `name`, `type`, `isFreePreview` and `durationMinutes`.
3. Integration: logged-out `GET /api/v1/shiksha/[courseId]` and `?slug=` for a Paid Course and a Free Course return no step `content` at all.
4. Integration: an enrolled non-Owner of a Paid Course gets content for Free Preview steps only. An Owner (a seeded `SUCCESS` SHIKSHA payment) gets everything.
5. Integration: a learner who enrolled while the course was free still gets everything after an admin sets a price.
6. Integration: `PATCH /user/shiksha/course` on a Locked Step returns `403` and changes nothing.
7. Integration: a `userId` in the query or body that differs from the token never changes what is returned.
8. Unit (Platform): the learn page renders the Locked Step card with the price and a Buy link carrying `productType=SHIKSHA`, the course id and `next`, and never renders step content for it.
9. Unit: Site Search indexing a Paid Course stores no body for non-preview steps.
10. Integration: `PUT /api/v1/shiksha/[courseId]` without an admin token returns `401`/`403` and changes nothing.
11. Integration: a legacy enrollment with no `enrolledWhileFree` field keeps Full Access to a course that has a price.

## Acceptance criteria

- [ ] No API response, page prop or Search Entry contains the content of a step the viewer can't open.
- [ ] Enrolling in a Paid Course is free and unlocks only Free Preview steps.
- [ ] Learners who enrolled while a course was free (including every enrollment made before this slice) keep Full Access after it gets a price.
- [ ] Only admins can `PUT`, `PATCH` or `DELETE` a course.
- [ ] `isPremium` always equals `isPaidCourse(course)` after any save.
- [ ] Admins can toggle Free Preview on a step. The first Chapter of a new course is Free Preview.
- [ ] Opening a Locked Step shows the Locked Step card with a working Buy link.
- [ ] Tests 1–11 pass.

## Blocked by

None. This can start immediately.
