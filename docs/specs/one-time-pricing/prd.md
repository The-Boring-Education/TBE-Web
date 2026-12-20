# PRD: One-time pricing for DSA Yatra and On-Campus

Status: S1–S10 shipped in #1426; S11 (Dev rollout) and S12 (Prod release) are open · Owner: @imsks · Tracked on PR #1426 · Depends on #1412 · Slices: [slices.md](./slices.md) · Rollout: [rollout.md](./rollout.md) · Decision: [ADR 0002](../../adr/0002-one-time-products-keep-access-records.md)

## Problem Statement

Learners pay for DSA Yatra and On-Campus in ways that don't match what we want to sell.

- DSA Yatra promises "one-time payment, lifetime access", but it also sells 3- and 6-month plans next to the lifetime one. Its pricing page still says "Subscribe" and "Cancel anytime", and the server records a DSA purchase as a subscription.
- On-Campus sells four time-limited plans (1, 3, 6 and 12 months). Learners have to guess how long their placement season will last, campus coupons are tied to particular durations, and the copy talks about "duration-based access".
- Admins can't see or change prices without running a script against each environment. They can't see who bought what, and they can't give or take away access when helping a learner, honouring a campus deal or processing a refund.
- Once #1412 ships, time-limited access really expires. Learners who bought a few months of DSA Yatra or On-Campus in an earlier placement season would lose access, which is the opposite of the "pay once" story we want to tell.

## Solution

DSA Yatra and On-Campus each have one price, paid once, for lifetime access.

- Each product's pricing page shows a single plan with a "pay once, keep it forever" message. Learners who already own the product see "You own this" instead of a buy button, and checkout refuses to charge them twice.
- Both products' time-limited plans are retired: DSA Yatra's 3 and 6 months, and On-Campus's 1, 3, 6 and 12 months. Everyone who already bought any of them keeps access for life, and anyone whose past payment never turned into access gets it repaired.
- Admins get:
  - a Pricing page to set the price, crossed-out price, copy, features and whether a plan is active
  - a Purchases page listing every order and its status
  - an Access holders view to give lifetime access to an existing learner, or take it away, with a note
- The two products stay separate: buying one never unlocks the other.
- Prices live in each environment's plan catalog. Rolling out means shipping the code, setting the plans in the Admin UI on Dev, then doing the same on Prod after sign-off. There are no new environment variables.

## User Stories

Learner: choosing and paying

1. As a learner, I want to see one DSA Yatra price, so that I know exactly what I'll pay.
2. As a learner, I want to see one On-Campus price instead of four durations, so that I don't have to guess how long my placement season will last.
3. As a learner, I want the pricing page to say "one-time payment, lifetime access", so that I know there is nothing to renew or cancel.
4. As a learner, I want to see the original price crossed out next to the current one, so that I understand the offer.
5. As a learner, I want no "Subscribe", "Cancel anytime" or "per month" wording anywhere in DSA Yatra or On-Campus, so that the offer isn't confusing.
6. As a signed-out learner, I want the buy button to take me to login and back to pricing, so that I don't lose my place.
7. As a learner, I want checkout to show the price the server will charge, including any coupon, so that I pay what I saw.
8. As a campus learner, I want my institution's coupon to work on On-Campus, so that I get the campus discount.
9. As a learner, I want access to unlock as soon as my payment succeeds, so that I can start right away.
10. As a learner who owns DSA Yatra, I want buying On-Campus to unlock On-Campus, so that owning one product never gets in the way of buying the other.

Learner: after buying

11. As an owner, I want the pricing page to show "You own this, go to dashboard" instead of a buy button, so that I don't pay twice by mistake.
12. As an owner, I want checkout to tell me I already own the product and not charge me, so that I'm never charged twice.
13. As an owner, I want my access never to expire, so that I can come back in any placement season.
14. As a learner who bought a time-limited DSA Yatra or On-Campus plan earlier, I want lifetime access, so that I'm treated at least as well as someone buying today.
15. As a learner whose payment succeeded but who never got access, I want my access repaired, so that I get what I paid for.
16. As a free learner, I want the free preview to stay as it is, so that I can try before I buy.
17. As a free learner, I want lock banners and upsell prompts to say "unlock lifetime access" rather than "subscribe", so that every prompt matches the offer.
18. As a learner whose access was taken away (for example after a refund), I want to be able to buy again later, so that I'm not locked out forever.

Admin: pricing

19. As an admin, I want a Pricing page listing every plan grouped by product, so that I can see what each environment is selling.
20. As an admin, I want to edit a plan's price, crossed-out price, name, description and features, so that I can change pricing without a release.
21. As an admin, I want to create the On-Campus one-time plan from the Admin UI, so that rollout doesn't need scripts.
22. As an admin, I want to deactivate a plan, so that I can retire the old time-limited plans.
23. As an admin, I want to confirm before deleting a plan, so that I don't remove one by accident.
24. As an admin, I want plans that learners can't buy flagged "Not sellable", so that an active-looking plan doesn't mislead me.
25. As an admin, I want to point a coupon at the DSA Yatra or On-Campus plan from the coupon form, so that campus deals keep working after the switch.

Admin: purchases and access

26. As an admin, I want to list payments by product, status, access-granting status, email or order id, so that I can quickly answer "did my payment go through?".
27. As an admin, I want to find paid orders that never turned into access, so that I can fix them before the learner writes in.
28. As an admin, I want to list everyone with access to DSA Yatra or On-Campus and see why they have it (purchase, admin grant or backfill), so that I can explain any learner's access.
29. As an admin, I want to give lifetime access to an existing learner by email with a required note, so that I can handle support cases and campus deals.
30. As an admin, I want a clear message when the email has no account or the learner already has access, so that I don't create duplicates.
31. As an admin, I want to take away a learner's access with a required note (for example a refund reference), so that refunded learners lose access.
32. As an admin, I want taking access away to work even when the learner's payment succeeded, so that refunds are enforced.
33. As an admin, I want every grant and revoke to show who did it and when, so that access changes can be audited.

Business and engineering

34. As the business, I want only one-time plans to be sellable for DSA Yatra and On-Campus, so that lifetime access is never sold at a one-month price, even if an old plan is left active.
35. As the business, I want each coupon to target one product's plan, so that a DSA Yatra promotion never discounts On-Campus.
36. As the business, I want each product to unlock only its own content, so that the two can be priced independently.
37. As the business, I want every DSA question listing to respect the DSA paywall, so that paid answers only go to paying learners.
38. As an engineer, I want a backfill that can target each environment, with a dry run and a production confirmation, so that migrating access data is safe and repeatable.
39. As an engineer, I want the backfill to be safe both before and after #1412 ships, so that we can run it first in Prod and never cut anyone off.
40. As an engineer, I want no new environment variables, so that rollout is a deploy plus plan data in each environment.
41. As an engineer, I want Prep Yatra subscriptions to keep working exactly as #1412 defines them, so that this change doesn't break another product.

## Implementation Decisions

**Foundation**

- Builds on #1412's payments module, which provides:
  - one product catalog describing how each product is sold
  - prices calculated on the server
  - orders that settle and grant access exactly once
  - paywalls that read the signed-in session
  - expiry enforced for Subscription Products
- No slice starts until #1412 is merged into development, except the backfill.

**How access works**

- DSA Yatra and On-Campus become One-Time Products in the product catalog.
- Their access stays in Access Records rather than being looked up from payments by plan key. The access check therefore depends on where a product's access is stored, not on whether it expires:
  - Products with Access Records need an active Access Record that hasn't ended.
  - Item products (interview sheets, courses) keep their payment-based check.
  - Prep Yatra stays a Subscription Product.
- A successful purchase of DSA Yatra or On-Campus creates exactly one lifetime Access Record. It records the source (purchase), the order reference and the plan key, whatever terms the plan carries.
- Access Records alone decide access. There is no fallback that treats a successful payment as access.
  - Old purchases with no Access Record are repaired by the backfill.
  - This replaces the earlier "payment as a fallback" decision; #1412 already removed that fallback.
- #1412's "you already own this one-time product" check at order creation now covers DSA Yatra and On-Campus, using the Access Record check. A learner whose access was revoked is not an owner and can buy again.
- The DSA questions listing grouped by topic gets the same paid/free gating as the DSA sheet. Full answers go only to a viewer with paid access (taken from the session) or to an admin.

**Plans, coupons and checkout**

- For One-Time Products, only active one-time plans (no duration) are sellable. Only these plans are:
  - listed on pricing pages
  - quoted and sold
  - used for pricing-page coupon banners
  - offered in the coupon picker
- Time-limited plans of One-Time Products are ignored even if active. Having one sellable plan per One-Time Product is a convention: the admin "Not sellable" flag makes mistakes visible, but saving isn't blocked.
- Plan keys: DSA Yatra keeps `lifetime`. On-Campus's single plan is `oncampus`.
  - Coupons match on plan key only, so separate keys keep DSA Yatra and On-Campus coupons apart.
  - `oncampus` is already the key the On-Campus paywall checks use.
- The quote reports when the signed-in learner already owns the product. Checkout and the pricing pages then show an "already owned" state that links to the product dashboard.

**Pricing pages**

- DSA Yatra and On-Campus use one shared one-time pricing page. Each app passes in its own theme and copy: hero, stats, FAQ, trust signals and SEO text.
- Prep Yatra's pricing page is untouched.
- Subscription and duration wording becomes one-time/lifetime wording on both products' pricing pages, upsell prompts, lock banners and marketing copy.

**Admin**

- The Admin Pricing page uses the existing admin plan endpoints. The admin plan list also says whether each plan is sellable.
- New admin-only endpoints. The acting admin comes from the verified admin session.
  - **List payments:** filter by product, payment status, access-granting status, email or order id. Paged on the server, with a total.
  - **List access holders:** filter by product, search, and include revoked. Paged on the server.
  - **Grant:** email, product (DSA Yatra or On-Campus) and a required note. Creates a lifetime Access Record with source "admin grant". An unknown email returns "not found"; a learner who already has access returns a conflict.
  - **Revoke:** learner, product and a required note. Ends all of the learner's active Access Records for that product and records who, when and why. Payments are never changed.
- New Access Record fields: source (purchase, admin grant or backfill), granted by, note, revoked at, revoked by and revoke note. #1412 already adds the order reference and plan key.

**Backfill**

- One script that can target local, dev or prod using the API's existing per-environment env files. It has a dry run, needs an explicit confirmation for production, and running it twice changes nothing.
- It gives every active DSA Yatra and On-Campus Access Record lifetime access, keeping the start date and remembering the previous end date so the change can be undone.
- For every successful DSA Yatra or On-Campus purchase whose learner has no Access Record for that product, it creates a lifetime Access Record with source "backfill" and the order reference.
- It never reactivates revoked records and never touches Prep Yatra.
- It works with both today's code and #1412, so it can run in Prod before #1412 is released there.

**Rollout**

- No new environment variables. Each environment's plan catalog is the switch.
- Dev first, then Prod after sign-off. Both products' time-limited plans are retired in each environment's Admin UI.
- Hiding the Pricing Surface in Prod is a separate Site Setting, owned by the Site Settings work.

## Testing Decisions

A good test checks behaviour through a module's public interface: the HTTP response, the access rule's answer, what a settled order grants. It never asserts on internals or mocks the thing being tested.

What gets tested:

- **Access rule and granting access:** extend #1412's in-memory payments integration suite (fake gateway):
  - a one-time purchase creates one lifetime Access Record
  - cross-product purchases
  - owners are refused
  - a revoked learner can buy again
  - a time-limited plan of a One-Time Product can't be bought
  - Prep Yatra is unchanged
- **Sellable plans:** route tests for the public plan list, quotes, order creation and coupon banners.
- **Admin endpoints:** route tests that run the real admin check, not a pass-through mock, using signed tokens like #1412's route tests. Cover the payments list, the access holders list, grant (created, not found, already has access) and revoke.
- **DSA grouped-by-topic gating:** a route test with and without a paid session.
- **Backfill:** the planning step is a pure function (records and successful payments in; conversions and creations out) with unit tests for repeat runs and revoked records.
- **Pricing and checkout UI:** Playwright against a mocked API:
  - DSA pricing (updated)
  - On-Campus pricing (new): single plan, call to action, owned state
  - checkout owned state
- **Admin UI:** a manual QA checklist in the rollout runbook. The admin app has no test harness.

Prior art: #1412's payments integration suite and signed-token route tests, the existing admin route tests, and the DSA pricing and checkout Playwright specs.

## Out of Scope

- Changing Prep Yatra's pricing or subscription model.
- Bundles, or one product unlocking the other.
- Automatic refunds through the payment gateway, or marking payments as refunded. Refunds stay manual in Cashfree; revoking ends access.
- Granting access to people who haven't signed up yet.
- Hiding the Pricing Surface (pricing nav, pricing pages, "View plans" and "Upgrade" prompts). That's the Pricing Surface Site Setting in the Site Settings work.
- Renaming the stored "subscription" records for one-time products.
- Revenue reporting changes.

## Delivery Slices

The work ships as 12 thin slices. Each one's full scope and acceptance criteria are in [slices.md](./slices.md), and progress is ticked on PR #1426. There are no GitHub issues for them.

| #   | Slice                                                                                                                                     | Type | Blocked by    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------- |
| S1  | [DSA Yatra and On-Campus become One-Time Products](./slices.md#s1-dsa-yatra-and-on-campus-become-one-time-products)                       | AFK  | #1412         |
| S2  | [Only one-time plans are sellable for One-Time Products](./slices.md#s2-only-one-time-plans-are-sellable-for-one-time-products)           | AFK  | S1            |
| S3  | [Checkout tells owners they already own the product](./slices.md#s3-checkout-tells-owners-they-already-own-the-product)                   | AFK  | S1            |
| S4  | [DSA grouped-by-topic listing respects the DSA paywall](./slices.md#s4-dsa-grouped-by-topic-listing-respects-the-dsa-paywall)             | AFK  | #1412         |
| S5  | [One shared one-time pricing page](./slices.md#s5-one-shared-one-time-pricing-page)                                                       | AFK  | S1            |
| S6  | [Admin Pricing page](./slices.md#s6-admin-pricing-page)                                                                                   | AFK  | S2            |
| S7  | [Admin Purchases page: Payments](./slices.md#s7-admin-purchases-page-payments)                                                            | AFK  | #1412         |
| S8  | [Access holders, admin grant and revoke](./slices.md#s8-access-holders-admin-grant-and-revoke)                                            | AFK  | S1, S7        |
| S9  | [Coupons can target the one-time plans](./slices.md#s9-coupons-can-target-the-one-time-plans)                                             | AFK  | S2            |
| S10 | [Backfill: grandfather time-limited buyers and repair access](./slices.md#s10-backfill-grandfather-time-limited-buyers-and-repair-access) | AFK  | none          |
| S11 | [Dev rollout](./slices.md#s11-dev-rollout)                                                                                                | HITL | S1–S10, #1412 |
| S12 | [Prod release and cleanup](./slices.md#s12-prod-release-and-cleanup)                                                                      | HITL | S11           |

## Further Notes

- **Dependencies:** #1412 must be merged before the slices start (the backfill is the exception). The Pricing Surface Site Setting is only needed if the business wants pricing hidden in Prod.
- **Release gate:** run the backfill in Prod before #1412 is released to Prod. Otherwise learners whose DSA Yatra or On-Campus period has ended, and anyone whose payment never became access, lose access at deploy.
- **Dev prices are placeholders:** DSA Yatra ₹499 (crossed out ₹1,999) and On-Campus ₹1,199 (crossed out ₹4,788). Final Prod prices are set in the Admin UI at release.
- **Live catalog on 2026-12-06 (same on Dev and Prod):**
  - DSA Yatra: `3months` ₹499, `6months` ₹999, `lifetime` ₹1,399 (crossed out ₹2,999)
  - On-Campus: `1months` ₹199, `3months` ₹499, `6months` ₹999, `12months` ₹1,399 (crossed out ₹2,999)
  - Prep Yatra: no plans
- **Decisions made while the owner was away (to review on the spec PR):**
  - building on #1412
  - the backfill release gate
  - "remove pricing from Prod" means retiring the old plans here; hiding the Pricing Surface is left to the Site Settings work
  - Access Records alone decide access
  - DSA Yatra's 3- and 6-month plans are retired as well, and their buyers are grandfathered like On-Campus's (found in the live catalog during implementation)
