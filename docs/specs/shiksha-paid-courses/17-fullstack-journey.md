# C17: Full-stack Playwright journey

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 48

## Parent

Index: [README](./README.md) · Harness: [C15](./15-fake-gateway-and-harness.md)

## What to build

The same story as [C16](./16-journey-integration-test.md), through the real UIs, in a browser.

`apps/testing/src/e2e-fullstack/shiksha-paid-course.spec.ts`:

1. **Admin, in Admin:**
   - Courses → New course: name, slug, cover, ₹499, crossed-out ₹999. Save.
   - Landing Page tab: pick a theme, fill the hero, add two stats, one persona, one FAQ. Save.
   - Steps tab: add Chapter 1 (MDX with `<Video>`, `<Callout>` and `<Quiz>`; mark Free Preview), Chapter 2 (MDX with `<Playground>`) and a required Mini Project. Drag the Mini Project after Chapter 2. Type broken MDX into a new step and see the inline error, then cancel.
   - Coupons tab: create a ₹400 flat coupon for this course and make it featured.
   - Preview as learner: the DRAFT landing page renders with the preview banner.
   - Publish.
2. **Learner, on Platform:**
   - The landing page shows the theme, the "Why" chart, the persona, "What you'll build", the curriculum with Preview and lock badges, ₹99 with ₹499 crossed out, and the launch ribbon.
   - Enroll free to preview. Chapter 1 renders the video and callout, and the quiz answers. Chapter 2 shows the Locked Step card.
   - Buy → checkout shows the coupon applied and ₹99 → fake gateway **Pay** → payment status success → back on Chapter 2, unlocked, with the playground loaded.
   - Complete the chapters. Submit the Mini Project with a GitHub link. See 30 points feedback.
   - Finish screen: the certificate, "Projects Built 1 of 1" with the link.
3. **Admin, in Admin:** Learners & Submissions shows the learner, the reason Purchase, and the submission link.

A second, shorter spec covers **payment failure**: fake gateway **Fail** → the status page shows failure with Retry → Pay → unlocked.

Rules: no `page.waitForTimeout`. Wait on responses (`page.waitForResponse`) and visible states. Each spec creates its own course with a unique slug, so specs can run in parallel and re-run.

## Acceptance criteria

- [ ] Both specs pass in the C15 workflow on CI and locally.
- [ ] The specs don't mock any TBE API. Only the payment gateway is fake.
- [ ] Traces and screenshots are uploaded on failure.

## Blocked by

- [C15](./15-fake-gateway-and-harness.md)
- [C6](./06-course-coupons.md)
- [C7](./07-mdx-step-content.md)
- [C8](./08-quiz-and-playground.md)
- [C10](./10-finish-screen.md)
- [C12](./12-landing-story-sections.md)
- [C13](./13-landing-what-youll-build.md)
