# C14: Course Bundle v2

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 45

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md)

## What to build

Contributors can write a whole new-style course as a Course Bundle: steps, Mini Projects, MDX and landing content. Pricing stays out (C3).

- `validateCourseBundle` accepts:
  - the step fields of [§3](./00-contracts.md#3-course-step-fields): `type`, `contentFormat`, `isFreePreview`, `isOptional`, `durationMinutes`, `requirements`, `starterRepoUrl` and `solutionUrl`
  - `course.theme` and `course.landing`, validated by `validateCourseLanding` ([§9](./00-contracts.md#9-landing-content))
- It still rejects price, premium and coupon fields (C3).
- The bundle validator and the import route compile every MDX step ([§7](./00-contracts.md#7-step-content)) and report failures with the field path, line and column, for example `chapters[4].content: line 12: Unknown component <Quizz>`.
- Import and export round-trip every new field. Export never includes price, coupons or Featured Coupon.
- `pnpm validate:course-bundles` (#1350) and its CI workflow pick up the new rules automatically. Bump the bundle format version and keep accepting v1 bundles (all steps become MARKDOWN Chapters).
- Update `docs/shiksha/course-bundle-schema.md` and the worked example with a Mini Project, an MDX step and landing content.

### Tests to write

None are required: the user chose not to test the bundle in the PRD. Keep the existing bundle tests passing and update the worked example so `validate:course-bundles` passes in CI.

## Acceptance criteria

- [ ] A bundle can describe every new course field except pricing, and round-trips through import and export.
- [ ] Broken MDX or invalid landing content fails validation with a precise message.
- [ ] v1 bundles still import.
- [ ] The docs and worked example are updated, and existing bundle tests pass.

## Blocked by

- [C3](./03-pricing-migration.md)
- [C7](./07-mdx-step-content.md)
- [C9](./09-mini-projects.md)
- [C12](./12-landing-story-sections.md)
