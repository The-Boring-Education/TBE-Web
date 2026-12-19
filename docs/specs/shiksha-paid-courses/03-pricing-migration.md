# C3: Pricing migration, and Course Bundles stop carrying price

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 44, 45 (price part)

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md)

## What to build

Make existing data follow the new paid rule, and take pricing out of contributor hands.

- **Script** `pnpm --filter @tbe/api run migrate:course-pricing`, with `--dry-run` as the default and `--apply` to write:
  - Report every course in a table: slug, status, `isPremium`, `price`, and the outcome. Outcomes are "Free (unchanged)", "Paid (unchanged)", "**Becomes Free: isPremium without price**" and "**Becomes Paid: price without isPremium**".
  - Report the count of enrollments to backfill.
  - Apply: set `isPremium = isPaidCourse(course)` on every course, and `enrolledWhileFree: true` on every existing enrollment that doesn't have it. Every course has effectively been free until now, because nothing enforced payment. C1 already treats a missing field as `true`, so this backfill only makes the data explicit; access doesn't depend on when it runs.
  - The script is idempotent: a second `--apply` changes nothing and reports 0.
  - It writes nothing without `--apply`, and prints the database host before running.
- **Course Bundle:**
  - `validateCourseBundle` rejects a bundle containing `course.price`, `course.compareAtPrice`, `course.isPremium` or any coupon field. The error is "Pricing is set in Admin, not in a Course Bundle".
  - Bundle import never changes an existing course's price, and creates new courses as Free.
  - Bundle export leaves pricing out.
  - The existing `content/shiksha/*.json` files and the bundle docs are updated to match.

### Tests to write

None are required: the user chose not to test the migration or the bundle in the PRD. Keep the existing bundle tests passing by updating fixtures that contain price.

## Acceptance criteria

- [ ] The dry-run lists every course and its outcome, and writes nothing.
- [ ] `--apply` makes `isPremium` match `isPaidCourse` for every course, and backfills `enrolledWhileFree: true` on existing enrollments.
- [ ] A second `--apply` reports no changes.
- [ ] Bundles can't carry price or coupons, and import never changes a course's price.
- [ ] Existing bundle tests pass.

## Blocked by

- [C1](./01-course-access.md): the `enrolledWhileFree` field and `isPaidCourse`.
