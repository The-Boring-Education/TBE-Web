# One-time pricing: slices

Spec: [PRD](./prd.md) · Rollout: [rollout.md](./rollout.md) · Decision: [ADR 0002](../../adr/0002-one-time-products-keep-access-records.md) · Tracked on PR #1426

Each slice is a thin piece of work that goes end to end and can be shown or checked on its own.

**AFK** slices can be built and merged without a human decision. **HITL** slices need a person: in this plan, the rollouts.

**Status:** S1–S10 are implemented on `feat/one-time-pricing`, one commit per slice (`feat(pricing): SN …`), instead of child PRs. S11 and S12 are next and need a person.

## How to work a slice

1. Wait until its blockers are merged, including #1412 where listed.
2. Branch from `feat/one-time-pricing` as `feat/one-time-pricing/sN-short-name`.
3. Open a PR into `feat/one-time-pricing` titled `SN: <slice name>`, and link the slice's section in this file.
4. Meet the acceptance criteria. If a decision changes, update the [PRD](./prd.md) or this file in the same PR.
5. When the slice's PR merges, tick the slice on PR #1426.

`feat/one-time-pricing` merges into `development` once S1–S10 are done. S11 and S12 happen after that.

There are no GitHub issues for these slices. This file is the spec, and the checklist on PR #1426 tracks progress.

## Dependency graph

```mermaid
graph LR
  P1412["PR 1412: payments hardening"] --> S1
  P1412 --> S4
  P1412 --> S7
  S1 --> S2
  S1 --> S3
  S1 --> S5
  S1 --> S8
  S7 --> S8
  S2 --> S6
  S2 --> S9
  S10 -.->|"release gate: run in Prod before PR 1412 ships there"| S12
  S1 & S2 & S3 & S4 & S5 & S6 & S7 & S8 & S9 & S10 --> S11
  S11 --> S12
```

| #   | Slice                                                       | Type | Blocked by    |
| --- | ----------------------------------------------------------- | ---- | ------------- |
| S1  | DSA Yatra and On-Campus become One-Time Products            | AFK  | #1412         |
| S2  | Only one-time plans are sellable for One-Time Products      | AFK  | S1            |
| S3  | Checkout tells owners they already own the product          | AFK  | S1            |
| S4  | DSA grouped-by-topic listing respects the DSA paywall       | AFK  | #1412         |
| S5  | One shared one-time pricing page                            | AFK  | S1            |
| S6  | Admin Pricing page                                          | AFK  | S2            |
| S7  | Admin Purchases page: Payments                              | AFK  | #1412         |
| S8  | Access holders, admin grant and revoke                      | AFK  | S1, S7        |
| S9  | Coupons can target the one-time plans                       | AFK  | S2            |
| S10 | Backfill: grandfather time-limited buyers and repair access | AFK  | none          |
| S11 | Dev rollout                                                 | HITL | S1–S10, #1412 |
| S12 | Prod release and cleanup                                    | HITL | S11           |

---

## S1: DSA Yatra and On-Campus become One-Time Products

Type: AFK · Blocked by: #1412 · User stories: 9, 10, 12, 13, 18, 36, 41

### What to build

Make DSA Yatra and On-Campus One-Time Products everywhere on the server.

- **What a purchase grants:** a successful purchase of either product creates exactly one lifetime Access Record with source "purchase", whatever terms the bought plan carries.
- **How access is checked:** every paywall for these products decides access from Access Records only (active and not ended). That covers:
  - the DSA sheet and topic summaries
  - aptitude, study guides and core subjects
  - premium interview sheets unlocked by On-Campus
  - the payment-status endpoint
- **Buying twice:** creating an order for a product the learner already owns is refused. A learner whose access was revoked is not an owner.
- **Prep Yatra** keeps #1412's subscription behaviour.
- Access Records gain a **source** field (purchase, admin grant or backfill). S8 and S10 use the same values.

### Acceptance criteria

- [ ] Buying DSA Yatra or On-Campus creates exactly one lifetime Access Record with source "purchase", the order reference and the plan key. This holds even when the plan bought has a duration.
- [ ] Settling the same order again (webhook replay, status page) does not create a second record.
- [ ] A DSA Yatra owner who buys On-Campus gets On-Campus access, and the reverse also works. Owning one product never unlocks the other.
- [ ] Ordering a product the learner already owns is refused with "You already own this product". After a revoke, the learner can buy again.
- [ ] Every DSA Yatra and On-Campus paywall returns paid content only when an active Access Record that hasn't ended exists for that product. A successful payment without an Access Record does not grant access.
- [ ] Prep Yatra purchases still create time-limited access that expires, and early renewals still start when the current period ends.
- [ ] The payments integration suite covers each criterion above.

## S2: Only one-time plans are sellable for One-Time Products

Type: AFK · Blocked by: S1 · User stories: 34

### What to build

For DSA Yatra and On-Campus, a plan is sellable only if it is **active and one-time** (no duration). The public plan list, quotes, order creation and pricing-page coupon banners all follow this rule, so an old time-limited plan left active can't be shown or bought.

The example plan seed should describe the target catalog:

- DSA Yatra `lifetime` and On-Campus `oncampus` as one-time plans
- DSA Yatra's old `3months` and `6months` plans, and On-Campus's old `1months`, `3months`, `6months` and `12months` plans, listed as inactive, because seeding never deactivates plans it isn't given

### Acceptance criteria

- [ ] The public plan list for DSA Yatra or On-Campus returns only active one-time plans, even when an active time-limited plan exists.
- [ ] A quote or order for a time-limited DSA Yatra or On-Campus plan is rejected as not available.
- [ ] Coupon banners on the DSA Yatra and On-Campus pricing pages only consider sellable plans.
- [ ] Prep Yatra's plan list, quotes and orders are unchanged.
- [ ] The example seed matches the target catalog: DSA Yatra ₹499 (crossed out ₹1,999) and On-Campus ₹1,199 (crossed out ₹4,788), as Dev placeholders.
- [ ] Route and unit tests cover the plan list, quote, order and banners.

## S3: Checkout tells owners they already own the product

Type: AFK · Blocked by: S1 · User stories: 7, 12

### What to build

When a signed-in owner opens checkout for a product they own:

- the quote reports that it is already owned
- checkout shows "You already own <product>" with a button to the product's dashboard instead of the pay button

For everyone else nothing changes, and checkout keeps showing the server's price including any coupon.

### Acceptance criteria

- [ ] A quote for a signed-in owner reports the product as already owned.
- [ ] Checkout shows the "already owned" state with a link to the product's dashboard and no pay button.
- [ ] Non-owners and signed-out visitors see today's checkout.
- [ ] A route test covers the quote flag, and the Playwright checkout spec covers the "already owned" state.

## S4: DSA grouped-by-topic listing respects the DSA paywall

Type: AFK · Blocked by: #1412 · User stories: 37

### What to build

The DSA questions listing that groups questions by topic serves full answers only to a viewer with paid DSA access (taken from the session) or to an admin. Everyone else gets the DSA sheet's free tier. The metadata response is unchanged.

### Acceptance criteria

- [ ] With no session, or a session without DSA access, the grouped listing applies the DSA sheet's free tier and returns no answers outside it.
- [ ] With a paid session, or as an admin, it returns full answers.
- [ ] A `userId` query parameter never changes what is returned.
- [ ] Route tests with signed tokens cover all three cases.

## S5: One shared one-time pricing page

Type: AFK · Blocked by: S1 · User stories: 1, 2, 3, 4, 5, 6, 11, 16, 17

### What to build

Replace the two near-identical pricing pages with one shared one-time pricing page. Each app passes in its theme and copy: hero, stats, FAQ, trust signals and SEO text.

- **Layout:** a single sellable plan shows as one centred card marked "one-time payment", with a buy-once button and no "Subscribe" or "Cancel anytime".
- **Owners** see "You own <product>" with a link to the dashboard.
- **Navigation:** signed-out learners go to login and come back; signed-in learners go to Platform checkout with the plan key.
- **Wording:** lifetime wording replaces subscription and duration wording in:
  - On-Campus pricing copy, FAQ and trust signals
  - both products' marketing copy, lock banners and upsell prompts
  - DSA Yatra SEO text
- Prep Yatra's pricing page is untouched.

### Acceptance criteria

- [ ] DSA Yatra and On-Campus pricing render from one shared component, each with its own theme and copy.
- [ ] One sellable plan shows as one centred card with the price, crossed-out price, features and "one-time payment".
- [ ] The button reads as a one-time purchase (for example "Buy once"). No "Subscribe", "Cancel anytime", "per month" or duration wording remains in either product.
- [ ] Owners see "You own <product>, go to dashboard" instead of the button.
- [ ] Signed-out learners go to login and back. Signed-in learners go to Platform checkout with `lifetime` (DSA Yatra) or `oncampus` (On-Campus).
- [ ] Lock banners and upsell prompts in both apps say "unlock lifetime access" or similar, never "subscribe".
- [ ] Prep Yatra pricing is unchanged.
- [ ] Playwright: the DSA pricing spec is updated, and a new On-Campus pricing spec covers the single plan, the button and the owned state.

## S6: Admin Pricing page

Type: AFK · Blocked by: S2 · User stories: 19, 20, 21, 22, 23, 24

### What to build

Add **Pricing** to the admin sidebar.

- **List:** every plan grouped by product, showing price, crossed-out price, one-time or duration, active, popular, display order and whether it is sellable.
- **Editing:** admins create and edit plans in one dialog (price, crossed-out price, name, description, features, popular, display order, active), and delete a plan after confirming.
- **Flag:** plans learners can't buy for their product are marked "Not sellable".

It uses the existing admin plan endpoints. The admin plan list adds a sellable flag for each plan.

### Acceptance criteria

- [ ] The admin sidebar has Pricing, and the page lists plans grouped by product with the fields above.
- [ ] Create and edit share one dialog. A plan can be switched on or off without opening the dialog.
- [ ] Delete asks for confirmation first.
- [ ] Validation:
  - price above 0
  - crossed-out price either 0 or at least the price
  - plan key is a lowercase slug
  - product is required
- [ ] Time-limited DSA Yatra or On-Campus plans show "Not sellable".
- [ ] Every change shows a success or failure toast, and the list refreshes.
- [ ] A route test checks that the admin plan list includes the sellable flag. Manual QA steps are in [rollout.md](./rollout.md).

## S7: Admin Purchases page: Payments

Type: AFK · Blocked by: #1412 · User stories: 26, 27

### What to build

Add **Purchases** to the admin sidebar, with a Payments tab listing orders newest first.

- **Columns:** learner name and email, product, plan key, amount, coupon, payment status, access-granting status, order id and date.
- **Filters:** product, payment status and access-granting status, plus search by email or order id.
- **Paging:** done on the server, with a total count.

It is backed by a new admin-only endpoint for listing payments.

### Acceptance criteria

- [ ] The Payments tab lists orders newest first with the columns above.
- [ ] Filters and search narrow the list. Paging is done on the server and shows the total.
- [ ] Paid orders that never turned into access can be found with the access-granting status filter.
- [ ] Signed-out callers get 401 and non-admins get 403.
- [ ] Route tests run the real admin check and cover the filters. Paging is applied only once.

## S8: Access holders, admin grant and revoke

Type: AFK · Blocked by: S1, S7 · User stories: 18, 28, 29, 30, 31, 32, 33

### What to build

Add an **Access holders** tab to Purchases.

- **List:** Access Records for DSA Yatra and On-Campus, showing learner, product, source, granted by, note, start date and status (active or revoked). Filters for product, search and "include revoked", paged on the server.
- **Grant:** lifetime access for an existing learner, by email, with a required note.
- **Revoke:** a learner's access to a product, with a required note. It ends all of the learner's active Access Records for that product and records who, when and why. The learner's payments are never changed.
- The acting admin comes from the admin session.
- New Access Record fields: granted by, note, revoked at, revoked by and revoke note.

### Acceptance criteria

- [ ] The Access holders tab lists records with the columns and filters above.
- [ ] Grant with email, product and note creates a lifetime Access Record (source "admin grant", granted by the acting admin). The learner gets access immediately.
- [ ] Grant with an unknown email says the user was not found. Grant for a learner who already has access says so and creates nothing.
- [ ] Revoke requires a note, ends every active record for that learner and product, and records who and when. The learner loses access immediately, even if they paid.
- [ ] After a revoke, the learner can be granted access again or can buy again.
- [ ] Both actions are admin-only: signed-out callers get 401 and non-admins get 403.
- [ ] Route tests cover list, grant (created, not found, already has access) and revoke. An access-rule test shows that a revoked learner with a successful payment has no access.

## S9: Coupons can target the one-time plans

Type: AFK · Blocked by: S2 · User stories: 8, 25, 35

### What to build

The coupon form's product picker gets a Plans group listing the sellable plans of DSA Yatra and On-Campus, labelled with the product name (for example "On-Campus · Lifetime"). Admins can then point campus coupons at `oncampus` without touching the database.

### Acceptance criteria

- [ ] The coupon form shows a Plans group with the sellable plans of DSA Yatra and On-Campus.
- [ ] A coupon targeting `oncampus` applies at On-Campus checkout and is rejected at DSA Yatra checkout.
- [ ] The existing product groups (sheets, courses, projects, webinars) are unchanged.
- [ ] Tests: the admin products endpoint returns the Plans group, and quotes apply or reject the coupon as above.

## S10: Backfill: grandfather time-limited buyers and repair access

Type: AFK to build. Running it is part of S11 and S12. · Blocked by: none. It must be ready before #1412 reaches Prod. · User stories: 14, 15, 38, 39

### What to build

One script that can target local, dev or prod using the API's existing per-environment env files. It has a dry run and needs an explicit confirmation for production.

- **Grandfathering:** gives every active DSA Yatra or On-Campus Access Record lifetime access. It keeps the start date, marks the source as "purchase" where it is missing, and remembers the previous end date so the change can be undone.
- **Repair:** creates a lifetime Access Record (source "backfill", with the order reference) for every successful DSA Yatra or On-Campus purchase whose learner has no Access Record for that product.
- **Safety:**
  - it never reactivates revoked records and never touches Prep Yatra
  - running it twice changes nothing
  - it works with today's data model and with #1412's, so it can run in Prod before #1412 is released there
- Use the same source values as S1.

### Acceptance criteria

- [ ] A dry run prints counts and examples of records to convert and records to create, and writes nothing.
- [ ] Production needs an explicit confirmation flag.
- [ ] A real run converts active DSA Yatra and On-Campus Access Records to lifetime access and keeps their previous end date.
- [ ] A real run creates one lifetime Access Record per learner and product for successful DSA Yatra and On-Campus purchases that have none.
- [ ] Inactive (revoked) records are never reactivated. A learner with any record for the product gets no new one.
- [ ] Prep Yatra records are untouched.
- [ ] A second run reports zero changes.
- [ ] The planning step is a pure function with unit tests covering conversion, creation, repeat runs, revoked records and ignoring Prep Yatra.

## S11: Dev rollout

Type: HITL · Blocked by: #1412 merged, S1–S10 merged into `feat/one-time-pricing`, and `feat/one-time-pricing` merged into `development` · User stories: 21, 22, 40

### What to build

Follow the Dev section of [rollout.md](./rollout.md):

1. Run the backfill on Dev: dry run first, then for real.
2. In Admin → Pricing, set up the Dev plans:
   - DSA Yatra `lifetime` at ₹499 (crossed out ₹1,999)
   - create On-Campus `oncampus` at ₹1,199 (crossed out ₹4,788)
   - deactivate DSA Yatra's `3months` and `6months` and On-Campus's four time-limited plans
3. Point campus coupons at `oncampus`.
4. Run the smoke checklist in Cashfree sandbox, then sign off.

### Acceptance criteria

- [ ] The backfill has run on Dev, and a second dry run shows zero changes.
- [ ] The Dev catalog has exactly one sellable plan each for DSA Yatra and On-Campus, and the old time-limited plans are inactive.
- [ ] Campus coupons on Dev target `oncampus`.
- [ ] Every item in the Dev smoke checklist passes.
- [ ] Sign-off is recorded as a comment on PR #1426.

## S12: Prod release and cleanup

Type: HITL · Blocked by: S11 · User stories: 22, 40

### What to build

Follow the Prod section of [rollout.md](./rollout.md):

1. Confirm the release gate: the backfill has run in Prod before #1412 ships there.
2. Release `development` to `production`, then run the backfill again.
3. In Admin → Pricing:
   - set the final Prod prices
   - create On-Campus `oncampus`
   - deactivate the six old time-limited plans (two DSA Yatra, four On-Campus), then delete them a day later
4. Point campus coupons at `oncampus`.
5. If the business wants pricing hidden, switch off the Pricing Surface Site Setting.
6. Run a real-money staff purchase and refund, then watch for errors for 48 hours.

### Acceptance criteria

- [ ] The backfill ran in Prod before #1412 reached Prod. After this release it ran again with zero changes, or only new ones.
- [ ] The Prod catalog has one sellable plan per product at final prices. The old time-limited plans were deactivated, then deleted.
- [ ] Campus coupons target `oncampus`.
- [ ] A staff purchase grants access. After a refund in Cashfree and a revoke with the refund reference, access is gone.
- [ ] No new payment or access-granting errors for 48 hours, and no paid orders stuck without access.
- [ ] The PRD status is set to shipped, and every slice is ticked on PR #1426.

---

## Code map (snapshot)

These are starting points as of `development` at `3de743ad` plus #1412 at `1e04691a`. Paths drift, so check before relying on them.

| Area                                     | Where to look                                                                                                                                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Product catalog (how each product sells) | `packages/constants/src/productCatalog.ts` (#1412)                                                                                                                                                                                                           |
| Payments module                          | `apps/api/src/lib/services/payment/` (`orders.ts`: `startCheckout`, `settleOrder`, `refreshOrder`; `fulfillment.ts`; `access.ts`; `resolveOrderAmount.ts`) and `docs/payments.md` (#1412)                                                                    |
| Access check                             | `checkPaymentStatusFromDB` in `apps/api/src/lib/database/queries/payment.ts`                                                                                                                                                                                 |
| Access Records                           | `apps/api/src/lib/database/models/PrepYatra/Subscription.ts` (shared by all products despite the folder name)                                                                                                                                                |
| Plan catalog                             | `apps/api/src/lib/database/models/SubscriptionPlan.ts`, `queries/subscription-plan.ts`, `pages/api/v1/subscription-plans/index.ts`, `pages/api/v1/admin/subscription-plans/index.ts`                                                                         |
| Coupons                                  | `apps/api/src/lib/database/queries/coupon.ts` (validation, pricing banners); picker data in `apps/api/src/pages/api/v1/products/index.ts`                                                                                                                    |
| Quote and orders                         | `apps/api/src/pages/api/v1/payment/quote.ts`, `create-order.ts`                                                                                                                                                                                              |
| DSA grouped-by-topic mode                | `handleDSAMode` in `apps/api/src/pages/api/v1/interview-prep/index.ts`; `getDSAQuestionsGroupedByTopic` in `queries/interview-prep.ts`                                                                                                                       |
| Session helpers                          | `getOptionalUserId` / `getAuthenticatedUserId` (`apps/api/src/middleware/userAuth.ts`); admin check via `withApiHandler(handler, { admin: {} })`, which sets `req.adminUser`                                                                                 |
| Pricing pages                            | `apps/dsayatra/src/pages/pricing.tsx`, `apps/oncampus/src/pages/pricing.tsx`, their `src/lib/*PricingPageConstants.ts`; shared card in `packages/components/src/common/pricing/`                                                                             |
| Copy                                     | `packages/constants/src/productConfigs.ts`, `packages/constants/src/pages/seo.ts`, `DsaUpsellModal.tsx` and `FreemiumLockBanner.tsx` in `packages/components/src/containers/Cards/`, On-Campus aptitude, core subjects, sheets and interview workspace pages |
| Checkout                                 | `apps/platform/src/pages/checkout.tsx`, `apps/platform/src/checkout/useCheckoutPricing.ts`                                                                                                                                                                   |
| Admin app                                | `apps/admin/src/App.tsx`, `components/layout/Sidebar.tsx`; template: `pages/CouponsPage.tsx`, `api/couponsApi.ts`, `api/productsApi.ts`                                                                                                                      |
| Scripts                                  | Template `apps/api/scripts/backfill-course-status.ts` and `scripts/lib/script-env.ts`; plan seed `scripts/seed-subscription-plans.ts` and `subscription-plans.example.json`                                                                                  |
| Tests                                    | `apps/testing/src/integration/payments/payments.integration.test.ts` and `src/test-utils/auth-token.ts` (#1412); `src/test-utils/api-handler-mock.ts`; `src/e2e/dsayatra/pricing.spec.ts`; `src/e2e/platform/payment-checkout.spec.ts`                       |
