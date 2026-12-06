# One-time pricing: rollout runbook

How to switch DSA Yatra and On-Campus to one-time pricing: Dev first, then Prod. Spec: [PRD](./prd.md) · [slices](./slices.md)

## Environments and env files

| Env   | API env file                | API base                                    | Cashfree |
| ----- | --------------------------- | ------------------------------------------- | -------- |
| local | `apps/api/.env.local`       | `http://localhost:3004/api/v1`              | sandbox  |
| dev   | `apps/api/.env.development` | `https://tbe-api-dev.vercel.app/api/v1`     | sandbox  |
| prod  | `apps/api/.env.production`  | `https://api.theboringeducation.com/api/v1` | live     |

- The scripts read `MONGODB_URI` (backfill) and `ADMIN_SECRET` (plan seed fallback) from these files.
- Never print, paste or commit their values.
- The env files are gitignored. Run the scripts from a checkout that has them; a fresh git worktree doesn't.
- This work adds no environment variables. Each environment's plan catalog is the switch.

## Release gate: before #1412 reaches Prod

Once #1412 is deployed:

- subscriptions expire
- a successful payment with no Access Record no longer counts as access

So run the backfill against Prod **before** #1412 is released to Prod: dry run, review, then confirm. The backfill is safe with today's code, so running it early is harmless. If #1412 is released together with this work, run the backfill right before that release.

## Commands

Backfill (the script is added by S10):

```sh
pnpm --filter @tbe/api run backfill:one-time-access -- --env dev --dry-run
pnpm --filter @tbe/api run backfill:one-time-access -- --env dev
pnpm --filter @tbe/api run backfill:one-time-access -- --env prod --dry-run
pnpm --filter @tbe/api run backfill:one-time-access -- --env prod --confirm-prod
```

Plan seed, only if the Admin UI can't be used:

```sh
cp apps/api/scripts/subscription-plans.example.json apps/api/scripts/subscription-plans.json  # gitignored; check the amounts
pnpm --filter @tbe/api run seed:subscription-plans -- --env dev
pnpm --filter @tbe/api run seed:subscription-plans -- --env prod --yes
```

Seeding only adds or updates the plans in the file; it never deactivates plans that aren't listed. That's why the example lists the old time-limited plans as inactive.

## Dev

Preconditions:

- #1412 is merged into `development`.
- S1–S10 are merged into `feat/one-time-pricing`, and that branch is merged into `development`.
- Dev has deployed the API, Platform, DSA Yatra, On-Campus and Admin.

1. **Backfill Dev:** dry run and review the counts, then a real run, then another dry run, which should show zero changes.
2. **Admin → Pricing (Dev).** Do this right after the deploy: until `oncampus` exists, On-Campus pricing shows no plans.
   - DSA Yatra `lifetime`: ₹499, crossed out ₹1,999, one-time, active.
   - Create On-Campus `oncampus`: ₹1,199, crossed out ₹4,788, one-time, active, popular. Features: the old 12-month plan's list plus "Lifetime access".
   - Deactivate DSA Yatra `3months` and `6months`.
   - Deactivate On-Campus `1months`, `3months`, `6months` and `12months`.
3. **Admin → Coupons:** move On-Campus campus coupons from the old plan keys to "On-Campus · Lifetime" (`oncampus`).
4. **Smoke checklist**, in Cashfree sandbox (below).
5. **Admin QA checklist** (below).
6. **Sign off** with a comment on PR #1426.

## Prod

1. **Release gate:** confirm the backfill has run in Prod since before #1412 reached Prod.
2. **Release** `development` to `production`.
3. **Backfill Prod again** (dry run, then `--confirm-prod`) to catch purchases made since the first run.
4. **Admin → Pricing (Prod):**
   - Set the final prices.
   - Create On-Campus `oncampus`.
   - Deactivate DSA Yatra's two and On-Campus's four old time-limited plans.
   - Delete them after 24 hours, once any pending orders for them have expired.
5. **Admin → Coupons:** move campus coupons to `oncampus`.
6. **Optional:** if the business wants pricing hidden, switch off the Pricing Surface Site Setting (Site Settings work). Selling continues: locked content still leads to checkout.
7. **Staff purchase with real money**, using a staff coupon:
   - confirm access is granted
   - refund in Cashfree
   - revoke in Admin → Purchases → Access holders, with the refund reference as the note
   - confirm access is gone
8. **Watch for 48 hours:**
   - Sentry payment and access-granting errors
   - Admin → Purchases → Payments filtered to failed access granting should stay empty

## Rollback

- **Code:** revert the release. Access Records written by purchases, admin grants and the backfill are lifetime records, and the previous code still accepts them.
- **Plans:** reactivate the old time-limited plans in Admin → Pricing. This only matters if the code was rolled back; the new code ignores them.
- **Grandfathering:** converted records keep their previous end date, so it can be restored if the business ever reverses this decision.

## Dev smoke checklist (Cashfree sandbox)

- [ ] A new learner buys On-Campus. The status page shows success, and aptitude, core subjects, the DSA section and premium interview sheets unlock.
- [ ] A DSA Yatra owner buys On-Campus. Both products are unlocked.
- [ ] An owner opens On-Campus pricing and sees "You own On-Campus". Opening the checkout link directly shows "You already own" with no pay button.
- [ ] On-Campus checkout with `productId=3months` says the plan isn't available, and so does DSA Yatra checkout with `productId=6months`.
- [ ] A campus coupon on `oncampus` discounts On-Campus checkout. The same code is rejected at DSA Yatra checkout.
- [ ] Learners who bought a 1-month On-Campus plan or a 3-month DSA Yatra plan before the change are still unlocked after the backfill.
- [ ] Signed out, the DSA grouped-by-topic listing returns no answers outside the free tier.
- [ ] Prep Yatra pricing and checkout behave as before.

## Admin QA checklist

- [ ] **Pricing:**
  - plans are grouped by product
  - create, edit, switch on/off, and delete with confirmation
  - "Not sellable" shows on the old time-limited plans
  - validation messages appear
- [ ] **Purchases → Payments:** filters, search by email and by order id, paging and total.
- [ ] **Purchases → Access holders:**
  - filters work
  - grant to an existing email works
  - an unknown email says not found
  - an existing owner says already has access
  - revoke with a note locks the learner out
  - granting again unlocks them
- [ ] **Coupons:** the Plans group is visible, and a coupon saves with `oncampus`.
