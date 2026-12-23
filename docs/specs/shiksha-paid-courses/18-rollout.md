# C18: Rollout

**Type:** HITL · **Label:** ready-for-human · **Status:** todo · **User stories:** 44, 50

## Parent

Index: [README](./README.md)

## What to do

Human steps to take this live. Record every result in the PR.

Before deploying C4 to either environment, check `usercourses` for duplicate
`(userId, courseId)` pairs. Stop if any exist and reconcile progress and
certificates with the course owner before building the unique compound index.
Verify the index is present before enabling purchases.

### Dev

1. Set `COURSE_REVALIDATE_SECRET` on the Dev API and Platform. Confirm `PAYMENT_GATEWAY` is **not** set on Dev or Production; Dev uses the Cashfree sandbox.
2. Run `pnpm release:migrate -- --env dev` (dry run; see [docs/release-migrations.md](../../release-migrations.md)). Review every "Becomes Free" and "Becomes Paid" row in the course-pricing report with the course owner, and set prices in Admin where a course should stay paid. Then run it with `--apply`, and confirm `--status` shows nothing pending.
3. Create the first course in Admin: details, price, theme and landing content, steps (at least one Mini Project), and the Featured Coupon. Preview it as a learner, then publish.
4. **Live check with the Cashfree sandbox:** set a test course to ₹1 and buy it with a sandbox card on Dev. Confirm:
   - the webhook settles the order
   - the Locked Step opens
   - Admin's Learners tab shows the reason Purchase
   - a second checkout is refused

   Then try a 100%-off coupon and confirm a ₹0 order that never reaches Cashfree.

5. Check Lighthouse on the landing page (mobile Performance ≥ 85, Accessibility ≥ 95), and validate the structured data with Google's Rich Results Test.

### Production

6. Set `COURSE_REVALIDATE_SECRET` on Production.
7. Follow the Prod Release checklist in [docs/release-migrations.md](../../release-migrations.md): `pnpm release:migrate -- --env prod` (dry run), review it, then `--apply --confirm-prod`, then `--status` shows nothing pending.
8. Create or import the first course, keep it in DRAFT, and preview it as a learner.
9. Publish it **before announcing**. Checkout only sells PUBLISHED courses, and that guard stays.
10. Straight away, buy it once on Production with a single-use 100%-off coupon (₹0, no Cashfree). Check the access and the Learners tab. Deactivate the coupon, and remove the test enrollment by hand.
11. Confirm the landing page updated within a minute and appears in Site Search, then announce.

## Acceptance criteria

- [ ] Every step above is done, with results (and the migration reports) attached to the PR.
- [ ] The first course is live on Production.

## Blocked by

- C1–C17
