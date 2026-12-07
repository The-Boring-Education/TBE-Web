# W1: Workshop fields, private links and admin-only writes

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 6, 9

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md). Decision: [ADR 0005](../../adr/0005-workshop-seats-live-on-the-webinar.md).

## What to build

Give a webinar what a paid Workshop or Cohort needs, and make sure only its attendees and admins can ever see the private parts.

- **Fields:** `kind`, `capacity`, `joiningLink` and `communityUrl`, with their validation. `registrationUrl` becomes required only for free webinars ([§2](./00-contracts.md#2-webinar-fields)).
- **Seat shape:** the new optional fields on `enrolledUsersList` entries ([§3](./00-contracts.md#entry-shape)). Nothing writes them yet; W3 and W8 do.
- **Public shape:** one public serializer for the list and the detail endpoints. It never returns `joiningLink`, `communityUrl` or `enrolledUsersList`, nor `registrationUrl` for paid webinars ([§4](./00-contracts.md#4-public-webinar-shape)). This also closes a live leak: the public list returns every attendee's name and email today, about 900 of them.
- **Admin-only writes:** create, PATCH and DELETE need an admin JWT or `x-admin-secret`. PATCH validates the new fields, refuses `enrolledUsersList`, and refuses the legacy `users` array on paid webinars ([§7](./00-contracts.md#admin-writes)). Today PATCH and DELETE have no auth at all, so once links exist anyone could swap a joining link for a phishing page.
- **Types:** the Webinar types used by the API and the apps gain the new fields. The type the apps read for public webinars has no private fields, so a page can't show one by accident.
- **Page props:** `getWebinarPageProps` passes `null` instead of `undefined` for a missing `registrationUrl`. Otherwise the page for a paid webinar fails to render, because Next.js can't serialize `undefined`.

Learners see no change yet. The webinar pages only read fields that keep their current values, and nothing in Platform reads `enrolledUsersList`.

### Setting the fields

Until Admin has a form for them (out of scope), admins set the fields with the admin-only PATCH and `x-admin-secret`. The command is in [§7](./00-contracts.md#admin-writes).

### Tests to write

Integration tests use in-memory MongoDB ([§9](./00-contracts.md#9-test-helpers)).

1. The public list and detail never include `joiningLink`, `communityUrl` or `enrolledUsersList`, even when all three are set and the list has entries.
2. A paid webinar's public detail has no `registrationUrl`. A free webinar's still does.
3. Admin-only writes:
   - POST, PATCH and DELETE without auth return 401, and with a non-admin learner token 403. Nothing changes.
   - The same requests with `x-admin-secret`, or with an admin token, succeed.
4. PATCH validation, each returning 400 with the webinar unchanged:
   - `kind: "MEETUP"`;
   - `capacity` of `0`, `-1` or `1.5`;
   - `joiningLink` of `http://…`, `javascript:alert(1)` or `/relative`;
   - a body containing `enrolledUsersList`;
   - a `users` array on a paid webinar.
5. PATCH accepts an `https:` link, and `null` or `""` clears it. `capacity: null` means unlimited.
6. Creating a paid webinar without `registrationUrl` succeeds. Creating a free one without it gives 400.
7. A webinar saved before this change reads as `kind: "WORKSHOP"` and `capacity: null`.
8. The legacy PATCH `users` array still adds `{ name, email }` registrations to a free webinar.

## Acceptance criteria

- [ ] The Webinar model has `kind` (default `WORKSHOP`), `capacity`, `joiningLink` and `communityUrl`, validated as in [§2](./00-contracts.md#2-webinar-fields), and `registrationUrl` is required only for free webinars.
- [ ] `enrolledUsersList` entries accept `userId`, `source`, `orderId`, `addedBy` and `enrolledAt`, and legacy `{ name, email }` entries are still valid.
- [ ] `GET /api/v1/webinar` and `GET /api/v1/webinar/:slug` go through one public serializer and never return `joiningLink`, `communityUrl` or `enrolledUsersList`. Paid webinars never return `registrationUrl`.
- [ ] Checking Production after deploy: `curl -s "$API/api/v1/webinar" | jq '[.data[] | has("enrolledUsersList")] | any'` prints `false`.
- [ ] POST, PATCH and DELETE on webinars need an admin JWT or `x-admin-secret`. Without either, nothing changes.
- [ ] PATCH rejects invalid values, any `enrolledUsersList`, and a `users` array on a paid webinar with 400, and saves nothing.
- [ ] The page for a paid webinar without `registrationUrl` renders.
- [ ] Free webinar pages, the webinars landing page and certificate generation work as before.
- [ ] Tests 1–8 above pass in the existing integration suite.

## Blocked by

None. W1 doesn't touch payments, so it can start now on `development` without waiting for #1412. Ship it first: it closes the attendee-email leak.
