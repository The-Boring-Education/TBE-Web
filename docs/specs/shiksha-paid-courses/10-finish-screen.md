# C10: Finish screen

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 29, 30

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#6-course-progress)

## What to build

Finishing a course feels like an achievement, and coming back is one click.

- **Finish screen:** shown when `isCourseComplete` first becomes true, and reachable later from the course page as "Your certificate". It has:
  - a celebration with motion (turned off for reduced motion)
  - the certificate with view and download (today's certificate flow)
  - **Projects Built X of Y**, listing each Mini Project with the learner's repo and live links, and "Build it now" for ones they skipped
  - a **Share on LinkedIn** button with prefilled text and the certificate link, using the existing share action and points
  - a "What next" link to other courses
- **Resume:** the course page's "Continue learning" opens the first required step that isn't done. If every required step is done, it opens the first unsubmitted Mini Project, then the finish screen.
- **Course page:** for an enrolled learner it shows the progress bar (required steps) and "Projects Built X of Y".

### Tests to write

1. Unit (Platform): the finish screen shows the certificate, "Projects Built 1 of 2" with the submitted links, and "Build it now" for the skipped one.
2. Unit: "Continue learning" targets the first unfinished required step, then the first unsubmitted Mini Project, then the finish screen.
3. Unit: motion is disabled under `prefers-reduced-motion`.
4. Integration: the course read for a completed learner includes the certificate id and progress counts used by the screen.

## Acceptance criteria

- [ ] Completing a course shows the finish screen with the certificate, Projects Built and a LinkedIn share.
- [ ] Learners resume at the right step.
- [ ] Tests 1–4 pass.

## Blocked by

- [C9](./09-mini-projects.md)
