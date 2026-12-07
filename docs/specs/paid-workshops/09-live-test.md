# W9: Live test on production

**Type:** HITL · **Label:** ready-for-human · **Status:** todo · **User stories:** 10, plus a hand check of the rest

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md).

## What to build

Prove the whole path on Production with a 100%-off coupon before the workshop is announced. Nothing here is code. It's the checklist that gets W1–W8 live.

A 100%-off coupon makes a ₹0 order, which #1412 settles on the server without Cashfree. So this run checks everything except the card payment itself, which is #1412's Cashfree path, already used by every other product.

### 1. Set up Production

- Create the workshop and seed its ₹999 plan, following [W2's steps](./02-workshop-price.md#seed-the-plan) against Production. Record in the PR: name, slug, date and time (IST), original price, capacity and community link.
- Leave `joiningLink` unset for now, so step 4 can check **Link coming soon**.
- Check that nothing private is public:

  ```bash
  curl -s "$API/api/v1/webinar" \
    | jq '[.data[] | (has("joiningLink") or has("communityUrl") or has("enrolledUsersList"))] | any'   # false
  curl -s "$API/api/v1/webinar/<slug>" \
    | jq '.data | {registrationUrl, joiningLink, communityUrl, price, isSoldOut}'   # only price and isSoldOut are set
  ```

- In Admin → Coupons, create a coupon that applies only to this workshop, with 100% off, `maxUsage: 1`, expiring tomorrow.

### 2. Buy a seat as a learner

Use a team member's normal (non-admin) account.

1. Signed out, open `/webinar/<slug>`: "₹999" with the original price crossed out, and **Book your seat**.
2. **Book your seat** goes to login, then back to checkout, which says "Workshop" and ₹999.
3. Apply the coupon: the total is ₹0 and the button says "Unlock for free".
4. The status page shows success, and its continue button opens `/learn`.
5. `/learn` shows **My workshops** with the title, kind, date and time in IST, **Link coming soon** and **Community**.
6. Back on the workshop page: **You're in** with **Open dashboard**.
7. Open the checkout link again and press pay: checkout says "You already have a seat in this workshop."
8. In Admin → Coupons, the coupon shows 1 of 1 used, and another account can't apply it.

### 3. Check Admin

1. **Workshops** shows the workshop with 1 seat taken out of its capacity.
2. Its attendees show the learner with ₹0 and the coupon code. **Export CSV** opens correctly in Google Sheets and in Excel.
3. **Add by email** with a second team member's account: they see the workshop on their `/learn`.

### 4. Joining link

Set `joiningLink` with the admin PATCH ([§7](./00-contracts.md#admin-writes)). After a reload, the learner's card shows **Join**, and it opens the session in a new tab.

### 5. Clean up

- Remove the two test seats so they don't take real ones. In `mongosh` on Production, after double-checking the ids:

  ```js
  db.webinars.updateOne(
    { _id: ObjectId("<webinar _id>") },
    {
      $pull: {
        enrolledUsersList: {
          email: { $in: ["<learner email>", "<teammate email>"] },
        },
      },
    },
  );
  ```

- Deactivate the coupon. The ₹0 order stays in payments as a real record; note its order id in the PR.

### Rollback

To stop sales at any time, set the plan's `isActive` to `false` through the admin plans API. The page then says **Booking opens soon**, and checkout refuses new orders. Seats already bought are untouched.

## Acceptance criteria

- [ ] #1412 and W1–W8 are merged and deployed to Production.
- [ ] The workshop and its plan exist on Production, and the values are recorded in the PR.
- [ ] The public API exposes no joining link, community link, attendee list or registration link for the workshop.
- [ ] A learner bought a seat with the 100%-off coupon and saw it end to end: page, checkout, status page, **My workshops**, **You're in**, and a refused second purchase.
- [ ] The coupon counted one use and can't be reused.
- [ ] Admin shows the attendee with the coupon, the CSV opens correctly, and a free seat added by email shows on that learner's dashboard.
- [ ] **Join** works once the joining link is set.
- [ ] The test seats are removed and the coupon is deactivated.
- [ ] Only then: announce.

## Blocked by

- [W1](./01-workshop-fields.md)–[W8](./08-admin-attendees.md) merged and deployed to Production.
- #1412 merged and deployed to Production, for ₹0 orders and coupon usage limits.
