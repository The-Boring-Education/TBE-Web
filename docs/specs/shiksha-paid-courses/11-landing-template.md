# C11: Course Landing Page template

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 1, 4, 9, 10, 11, 12, 13, 33, 41, 42

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md) ([§9](./00-contracts.md#9-landing-content), [§10](./00-contracts.md#10-course-themes), [§13](./00-contracts.md#13-revalidation))

## What to build

Every Course gets the new, themed, statically generated landing page at `/shiksha/<slug>`. It has a hero, an automatic curriculum and a final call to action, and Admin can edit the hero and theme. C12 and C13 add the remaining sections.

- **Course Landing module:**
  - `validateCourseLanding` and `buildLandingView` ([§9](./00-contracts.md#9-landing-content)), including the fallbacks for old courses.
  - The Course JSON-LD with `offers`, passed to `<SEO schema>`.
- **Course Themes:** `COURSE_THEMES` ([§10](./00-contracts.md#10-course-themes)), 4–6 palettes designed with the brand. They're applied as CSS variables on the landing root only.
- **Fields:** `theme`, `landing` (hero part used here) and `contentVersion` ([§2](./00-contracts.md#2-course-fields)). Course create and update validate them.
- **Rendering:**
  - `/shiksha/[courseSlug]` moves from `getServerSideProps` to `getStaticProps` + `getStaticPaths` (`fallback: "blocking"`, `revalidate: 600`).
  - The static props hold the logged-out redacted course ([§5](./00-contracts.md#5-course-access)), so they never contain step content.
  - The learn page keeps server-side rendering.
  - Missing, DRAFT or not-yet-live courses return `notFound`.
- **Preview as learner** (moved here from C2):
  - The editor button calls `POST /api/v1/admin/shiksha/[courseId]/preview-token` and opens Platform `/shiksha/preview/[courseId]?token=…`.
  - That's a **separate, server-rendered route** (`getServerSideProps`, `noindex`, `Cache-Control: private, no-store`). It renders the same landing components. Privileged output never enters the static cache of `/shiksha/[courseSlug]`.
  - The token, which is signed, scoped to that course and valid for 15 minutes, makes the viewer an admin for that course only ([§5](./00-contracts.md#5-course-access)), so DRAFT courses render and every step is OPEN.
  - Step links go to the learn page with `?preview=<token>`. The learn page is already server-rendered and accepts the same token.
  - A "Preview, not published" banner shows on both.
- **Revalidation:** Platform's `POST /api/revalidate-course` and the API hook ([§13](./00-contracts.md#13-revalidation)) run after every admin course write. This adds a new env var, `COURSE_REVALIDATE_SECRET`, to the API and Platform, and it's documented in the env reference.
- **Learner state:** enrolled, Full Access, progress and Featured Coupon load in the browser with `@tbe/query` (`staleTime` 5 minutes, key `["shiksha-course-access", courseId]`). While loading, buttons show a neutral skeleton, never a wrong "Buy".
- **Sections in this slice:**
  - **Hero:** title, tagline, highlights, hero image with a parallax layer, the price block (Free; or price, crossed-out price and Featured Coupon once C6 exists), and the primary button:
    - Enroll free, for a Free Course
    - Enroll free to preview, plus Buy, for a Paid Course when not enrolled
    - Buy ₹X, for a Paid Course when enrolled without Full Access
    - Continue learning, with Full Access
    - Logged-out visitors go to login with `redirect` back to this page.
  - **Curriculum:** every step in order with its type icon, duration, and Preview and lock badges. Free Preview steps link to the learn page.
  - **Final CTA:** repeats the price block and the primary button.
- **Motion:** `framer-motion` parallax and reveal, all disabled under `prefers-reduced-motion`. The page meets Lighthouse mobile Performance ≥ 85 and Accessibility ≥ 95 on a seeded course (check by hand and record it in the PR).
- **Admin Landing Page tab:** a theme picker (swatches) and the hero fields, with a live mini-preview using the same section components. Saving validates and triggers revalidation.
- **Analytics:** if #1434 has merged, `view_item` fires on landing view and `begin_checkout` keeps firing on checkout. Otherwise this is left as a follow-up note in the PR.

### Tests to write

1. Unit, `buildLandingView`: an old course with no landing data gives hero (from name, description and cover), curriculum and CTA only. Empty sections never appear, and the order is fixed.
2. Unit: the Course JSON-LD has `offers.price` 0 for a Free Course and the price for a Paid Course, in INR.
3. Unit, `validateCourseLanding`: limits and URL rules are enforced, with field-level errors.
4. Unit (Platform): the primary button is correct for each of the five viewer states, and a skeleton shows while access is loading.
5. Unit (Platform): the hero and curriculum render under each theme. Under reduced motion no parallax transform is applied.
6. Integration: the static props of a Paid Course contain no step content.
7. Integration: the revalidate endpoint refuses a wrong or missing secret with `401`, and revalidates the slug with the right one. An admin course update calls it, and an update still succeeds when it fails.
8. Unit (Admin): the Landing tab saves theme and hero, and shows validation errors.
9. Integration: the preview token opens a DRAFT course's landing page and steps for that course only. It's refused for another course, after expiry and when tampered with. The preview response is `noindex` and `no-store`.

## Acceptance criteria

- [ ] Every published course has the new landing page, including courses with no landing data.
- [ ] The landing page is static, contains no step content, and refreshes within a minute of an admin save.
- [ ] The primary button is right for every viewer state.
- [ ] Admins can choose a Course Theme and edit the hero.
- [ ] Admins can preview a DRAFT course as a learner without publishing it, and the preview is never cached or indexed.
- [ ] Lighthouse targets are met and recorded in the PR.
- [ ] Tests 1–9 pass.

## Blocked by

- [C1](./01-course-access.md)
- [C2](./02-course-editor.md)
