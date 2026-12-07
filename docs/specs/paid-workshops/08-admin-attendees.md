# W8: Admin attendees

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 7, 8

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md).

## What to build

Let admins see who's coming to each workshop and what they paid, export the list, and give free seats.

### API

The three admin endpoints in [§7](./00-contracts.md#admin-attendees), behind an admin JWT.

- **Webinars:** every webinar with seats taken and capacity, newest first, for the admin page's list.
- **Attendees:** one row per `enrolledUsersList` entry, built from three sources:
  - the entry itself: name, email, source, order id, who added it, when;
  - the learner's account (by `userId`): phone, from `contactNo`;
  - the Seat's order (by `orderId`): amount paid and coupon code.

  `ADMIN` Seats show ₹0 and no coupon. Legacy free-webinar entries show as `LEGACY` with ₹0. Totals count paid Seats, free Seats and revenue. Read accounts and orders in two batched queries, not one per attendee.

- **Add by email:** finds the account by email, case-insensitively, and takes a Seat ([§3](./00-contracts.md#taking-a-seat)) with `source: "ADMIN"` and `addedBy` set to the admin's email. It's only for paid webinars, it needs an existing account, and it may go over capacity, saying so with `overCapacity: true`. Responses and errors are as in [§7](./00-contracts.md#admin-attendees).

### Admin app

A **Workshops** entry in the admin sidebar, following the admin app's existing patterns: TanStack Query hooks in a `webinarsApi` module on the shared axios instance, shadcn/ui components, and `sonner` toasts.

- **List:** each webinar's name, date and time in IST, free or paid, kind, and seats taken out of capacity ("42 / 100", or "42" with no capacity). Paid webinars at or over capacity are highlighted.
- **Attendees:** a table with Name, Email, Phone, Source, Amount paid, Coupon and Enrolled at (IST), plus the totals.
- **Export CSV:** downloads the table as `<slug>-attendees-<YYYY-MM-DD>.csv`, built in the browser from the same data:
  - columns: Name, Email, Phone, Source, Amount paid (INR), Coupon, Order ID, Added by, Enrolled at (IST);
  - fields are quoted per RFC 4180 (commas, quotes and line breaks survive);
  - a cell that starts with `=`, `+`, `-` or `@` is prefixed with `'`, because names and phone numbers come from learners and a spreadsheet would run them as formulas;
  - the file starts with a UTF-8 BOM so Excel shows non-English names correctly.
- **Add by email:** a dialog with one email field, for paid webinars only. On success it toasts "Seat added". When the result is over capacity it toasts "Seat added. This workshop is now over capacity." When the learner already has a seat, it toasts "They already have a seat." Errors from the API are toasted as they come.

### Tests to write

Integration tests use in-memory MongoDB and real tokens ([§9](./00-contracts.md#9-test-helpers)).

1. Attendees for a workshop with a paid Seat, an admin Seat and a legacy entry:
   - the paid row has the order's amount and coupon code, and the learner's phone;
   - the admin row has ₹0, no coupon and `addedBy`;
   - the legacy row is `LEGACY` with ₹0 and comes last;
   - the totals match.
2. All three endpoints return 401 without a token and 403 for a learner who isn't an admin.
3. Add by email:
   - an existing account, given as `Asha@Example.com`, gets an `ADMIN` Seat;
   - the same learner again gives `{ added: false, reason: "ALREADY_HELD" }`;
   - an unknown email gives 404 "No TBE account uses this email.";
   - an invalid email gives 400;
   - a free webinar gives 400.
4. Adding to a full workshop succeeds with `overCapacity: true`.
5. An admin add and a payment for the same learner at the same time leave one Seat.
6. The webinar list has the right seats taken and capacity, newest first.

Unit tests for the CSV builder:

7. Column order and the header row are right.
8. A name with a comma, a quote and a line break survives a round trip through a CSV parser.
9. `=HYPERLINK(…)`, `+91…`, `-1` and `@x` become text cells.
10. The output starts with a UTF-8 BOM, and dates are in IST.

## Acceptance criteria

- [ ] Admins can open **Workshops**, see every webinar with seats taken out of capacity, and open a webinar's attendees.
- [ ] Each attendee shows name, email, phone, source, amount paid, coupon and when they enrolled, in IST, with totals for paid seats, free seats and revenue.
- [ ] **Export CSV** downloads exactly those rows, safe to open in Excel and Google Sheets.
- [ ] **Add by email** gives a learner with an existing account a free seat on a paid webinar, says when they already have one, and warns when it takes the workshop over capacity. A learner added this way sees the workshop on their dashboard (W7).
- [ ] Every endpoint requires an admin JWT.
- [ ] Tests 1–10 above pass in the existing unit and integration suites.

## Blocked by

- [W3](./03-enroll-in-webinar.md): Taking a Seat and paid Seats with order ids.
