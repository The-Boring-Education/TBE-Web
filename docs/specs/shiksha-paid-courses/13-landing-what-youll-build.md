# C13: Landing "What you'll build"

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 5

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#view-model) · Decision: [ADR 0007](../../adr/0007-mini-projects-are-course-steps.md)

## What to build

The landing page shows the course's Mini Projects automatically, so visitors see what they'll build.

- `buildLandingView` adds the `build` section whenever the Course has at least one Mini Project, in step order.
- Each card shows the Mini Project's title, its position ("After chapter 3"), duration, and a Required or Optional badge. It never shows the brief or requirements: the landing page is built from the logged-out view, where every step is locked, and those fields are never sent for a step the viewer can't open ([§3](./00-contracts.md#3-course-step-fields), [§5](./00-contracts.md#5-course-access)). Admins write the Mini Project's title so that it explains what gets built.
- A summary line reads "Build 3 projects you can show on GitHub".
- Cards animate in on scroll, with no motion under reduced motion.

### Tests to write

1. Unit, `buildLandingView`: `build` is present only with Mini Projects, sits between `who` and `curriculum`, and lists them in step order with the right "After chapter N".
2. Integration: the landing's static props never include any Mini Project's `content`, `requirements`, `starterRepoUrl` or `solutionUrl`, including Free Preview ones.
3. Unit (Platform): cards render title, position, duration and badge.

## Acceptance criteria

- [ ] Courses with Mini Projects show "What you'll build" without any admin input.
- [ ] No locked Mini Project detail reaches the page.
- [ ] Tests 1–3 pass.

## Blocked by

- [C9](./09-mini-projects.md)
- [C11](./11-landing-template.md)
