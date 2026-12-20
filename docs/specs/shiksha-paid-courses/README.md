# Shiksha Paid Courses: specs

PRD: [shiksha-paid-courses.md](../../prd/shiksha-paid-courses.md) · Contracts: [00-contracts.md](./00-contracts.md) · Decisions: [ADR 0007](../../adr/0007-mini-projects-are-course-steps.md), [ADR 0008](../../adr/0008-fake-payment-gateway.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) ("Shiksha Courses") · Builds on #1412

## Why

TBE wants to sell new Shiksha courses for ₹10–₹499, alongside free ones. Each course needs a landing page that sells it, Mini Projects that give learners something to show, richer content, and coupons. Today a course page is a plain overview, chapters are Markdown only, and **paid content isn't protected at all**.

Most of the plumbing exists already:

- `Course` has `price` (whole rupees), `status` and an ordered `chapters` array. `UserCourse` holds enrollment, progress and the certificate.
- #1412 sells `SHIKSHA` as a one-time product priced from the Course and fulfilled by course enrollment. It settles ₹0 orders without Cashfree and has a fake gateway for tests.
- Coupons exist (percent-only), with an admin CRUD. Admin has a course modal and a chapter modal.
- Course Bundles (`validateCourseBundle`, #1350) let contributors send course content as JSON.

What's missing:

- a paywall
- step types and Mini Projects
- MDX
- the landing template and themes
- flat coupons and course-level coupon management
- an editor page
- any test that walks the whole story

## User stories

The PRD's stories 1–50. Each slice lists the ones it covers.

## Decisions

1. **One template for every course.** Admins fill in a fixed set of sections, and empty ones are hidden. Themes are presets, not raw colours.
2. **Paid means `price > 0`**, in whole rupees. `isPremium` is derived and never edited. A coupon changes what one buyer pays; it never makes a course free for everyone.
3. **Enroll free, then buy.** Anyone logged in can enroll in a Paid Course and open its Free Preview steps. A Locked Step offers the Purchase. A learner who enrolled while the course was free keeps Full Access forever (`enrolledWhileFree`, set once, so no job runs when a price changes). Enrollments made before C1 have no value, which counts as free.
4. **Locked content never leaves the server.** Every course read goes through Course Access ([§5](./00-contracts.md#5-course-access)), and the viewer always comes from the verified token.
5. **Mini Projects are Course Steps** ([ADR 0007](../../adr/0007-mini-projects-are-course-steps.md)). They're optional by default and finished by submitting a GitHub link, with no review. The certificate needs required steps only, and the finish screen shows Projects Built X of Y. 30 points, BASE.
6. **MDX per step.** `contentFormat` keeps old Markdown working. JavaScript is blocked and components are allowlisted, taking string props and child elements only. `<Quiz>` is self-check only, and `<Playground>` is Sandpack for web languages only.
7. **Videos are YouTube** (unlisted for paid content) behind a swappable `<Video>`.
8. **Coupons**: percent or flat. They're attached from the course editor, and one can be featured on the landing page. Admin warns before saving a coupon that would make every product free, and attach or detach can never turn a course coupon into an all-products one.
9. **The landing page is static** and revalidated on demand when an admin saves. Learner state loads in the browser.
10. **Course Bundles never carry price or coupons.** Pricing is Admin-only.
11. **Built on #1412.** Payment and coupon slices wait for it.
12. **Tests:** a journey integration test on every PR, and a full-stack Playwright journey (with a Fake Payment Gateway, [ADR 0008](../../adr/0008-fake-payment-gateway.md)) on relevant PRs and nightly. One real ₹1 Cashfree sandbox purchase on Dev before Production.

## Found while writing these specs

Fixed in C1, which can ship before anything else. **The first one is worth a hotfix now:**

- `PUT /api/v1/shiksha/[courseId]` has no admin guard (only `PATCH` and `DELETE` do), so anyone can change any course.
- `GET /api/v1/shiksha/[courseId]` and `GET /api/v1/shiksha?slug=` return every chapter's full `content` to anyone, logged in or not.
- `POST /api/v1/user/shiksha/enroll` ignores price, and the learn page shows every chapter to any enrolled learner, so "premium" courses are free today.

Fixed in C2:

- The admin price field is labelled "₹ INR / Paise", but checkout reads it as whole rupees.

Fixed in C9 (for `SHIKSHA` certificates):

- `POST /api/v1/certificate` trusts a `userId` in the body and never checks that the course is complete.

Not fixed here, left for a follow-up:

- `POST /api/v1/certificate` for other programme types has the same problem.

## Out of scope

- Admin Grant and Revoke for courses (comps use a 100%-off coupon), and refunds (handled in Cashfree).
- Multi-course bundles, course subscriptions and EMI.
- Mini Project review, grading or AI review, and a public showcase.
- Running non-web languages in the playground. Signed-URL video hosting.
- An Instructor section, course reviews and ratings.
- Purchase receipt emails beyond today's enrollment email (Learner Emails, #1429, owns completion emails).
- Storing quiz answers or awarding points for them.

## How to work a slice

1. Wait until its blockers have merged. C4, C5 and C15 also need #1412 merged into `development`.
2. Branch from `development` as `feat/shiksha-paid-courses/cN-short-name`.
3. Open a PR titled `Shiksha Paid Courses CN: <slice name>` and link the slice's spec.
4. Meet every acceptance criterion, including the tests listed in the spec. If a decision changes, update the contracts or the spec in the same PR.
5. When the PR merges, set the slice's status below to `done`.

## Dependency graph

```mermaid
graph LR
  P1412["PR 1412: payments module"] --> C4
  P1412 --> C5
  P1412 --> C15
  C1 --> C3
  C1 --> C4
  C1 --> C9
  C1 --> C11
  C2 --> C6
  C2 --> C7
  C2 --> C9
  C7 --> C9
  C2 --> C11
  C4 --> C6
  C5 --> C6
  C7 --> C8
  C9 --> C10
  C11 --> C12
  C9 --> C13
  C11 --> C13
  C3 & C7 & C9 & C12 --> C14
  C4 & C6 & C9 & C10 --> C16
  C15 & C6 & C7 & C8 & C10 & C12 & C13 --> C17
  C16 & C17 & C14 --> C18
```

| #   | Spec                                                                                | Type | Label           | Blocked by                     | Status            |
| --- | ----------------------------------------------------------------------------------- | ---- | --------------- | ------------------------------ | ----------------- |
| C1  | [Lock paid content: Course Access and Free Preview](./01-course-access.md)          | AFK  | ready-for-agent | none                           | done (#1439)      |
| C2  | [Admin course editor](./02-course-editor.md)                                        | AFK  | ready-for-agent | none                           | done (#1442)      |
| C3  | [Pricing migration, and bundles stop carrying price](./03-pricing-migration.md)     | AFK  | ready-for-agent | C1                             | done (#1445)      |
| C4  | [Buy a Paid Course](./04-buy-a-course.md)                                           | AFK  | ready-for-agent | C1, #1412                      | done (#1460)      |
| C5  | [Flat-amount coupons](./05-flat-coupons.md)                                         | AFK  | ready-for-agent | #1412                          | done (#1461)      |
| C6  | [Course coupons and Featured Coupon](./06-course-coupons.md)                        | AFK  | ready-for-agent | C2, C4, C5                     | done (#1462)      |
| C7  | [MDX Step Content](./07-mdx-step-content.md)                                        | AFK  | ready-for-agent | C2                             | done (#1447)      |
| C8  | [Quiz and Playground in MDX](./08-quiz-and-playground.md)                           | AFK  | ready-for-agent | C7                             | done (#1449)      |
| C9  | [Mini Projects](./09-mini-projects.md)                                              | AFK  | ready-for-agent | C1, C2, C7                     | done (#1464)      |
| C10 | [Finish screen](./10-finish-screen.md)                                              | AFK  | ready-for-agent | C9                             | done (#1463)      |
| C11 | [Course Landing Page template](./11-landing-template.md)                            | AFK  | ready-for-agent | C1, C2                         | done (#1466)      |
| C12 | [Landing story sections](./12-landing-story-sections.md)                            | AFK  | ready-for-agent | C11                            | done (#1467)      |
| C13 | [Landing "What you'll build"](./13-landing-what-youll-build.md)                     | AFK  | ready-for-agent | C9, C11                        | done (#1465)      |
| C14 | [Course Bundle v2](./14-course-bundle-v2.md)                                        | AFK  | ready-for-agent | C3, C7, C9, C12                | done (#1468)      |
| C15 | [Fake Payment Gateway and full-stack E2E harness](./15-fake-gateway-and-harness.md) | AFK  | ready-for-agent | #1412                          | done (#1470)      |
| C16 | [Journey integration test](./16-journey-integration-test.md)                        | AFK  | ready-for-agent | C4, C6, C9, C10                | in review (#1469) |
| C17 | [Full-stack Playwright journey](./17-fullstack-journey.md)                          | AFK  | ready-for-agent | C15, C6, C7, C8, C10, C12, C13 | in review (#1471) |
| C18 | [Rollout](./18-rollout.md)                                                          | HITL | ready-for-human | C1–C17                         | todo              |

C1 to C15 have merged. C16 and C17 are in review, and C18 (Rollout) starts once they merge.

## Testing across slices

- **Unit tests** cover the deep modules: Course Access, Course Progress, Step Content, Course Pricing & Coupons, Course Landing and the Fake Gateway. They also cover the Admin editor, landing and learn page components.
- **Integration tests** (in-memory MongoDB, [§15](./00-contracts.md#15-test-helpers)) cover every route change, redaction, fulfillment and the journey (C16).
- **Full-stack E2E** (C15, C17) drives the real UIs. Only the payment gateway is faked, so courses, enrollments, coupons and orders are always exercised for real.
- **Not tested, by choice:** the pricing migration script (C3) and the Course Bundle changes (C3, C14). Existing bundle tests must keep passing.
