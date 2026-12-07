# W6: Workshops in the dashboard API

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 4, 6

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md).

## What to build

Give a learner's dashboard everything it needs to show their workshops, and nothing about anyone else.

- **`GET /api/v1/user/dashboard`** keeps every existing key and adds `enrolledWebinars: DashboardWebinar[]` ([§7](./00-contracts.md#public-and-learner)).
- **Whose:** the learner comes from the verified token, as the route already does. A webinar is included when an `enrolledUsersList` entry's `userId` is that learner. Legacy free-webinar registrations have no `userId`, so they never show up.
- **What:** `_id`, `slug`, `name`, `kind`, `dateAndTime`, `joiningLink` and `communityUrl`, with `null` for unset links and `WORKSHOP` for a missing `kind`. Workshops that haven't started come first, soonest first, then started ones, most recent first. Past workshops stay listed.
- **Never:** `enrolledUsersList` or any field from another attendee's entry. Build the response from a projection of only the fields above; never send a whole webinar document.
- **Index:** add a multikey index on `enrolledUsersList.userId`, because every dashboard load runs this lookup.

This is the only API that ever returns `joiningLink` or `communityUrl` to a learner.

### Tests to write

Integration tests use in-memory MongoDB and real tokens ([§9](./00-contracts.md#9-test-helpers)).

1. A learner with a Seat gets that webinar in `enrolledWebinars` with exactly the `DashboardWebinar` fields, including its links. The response contains no other attendee's name, email or id anywhere.
2. A learner without Seats gets `enrolledWebinars: []`, and the existing keys are unchanged.
3. Unset links come back as `null`, and a webinar without `kind` as `WORKSHOP`.
4. Only the token decides whose webinars come back. A `userId` naming another learner gets the route's existing 403.
5. A legacy `{ name, email }` entry with the learner's email but no `userId` doesn't include that webinar.
6. Order: two upcoming workshops come soonest first, and both come before a started one. Two started ones come most recent first.

## Acceptance criteria

- [ ] `GET /api/v1/user/dashboard` returns `enrolledWebinars` as in [§7](./00-contracts.md#public-and-learner), for the verified learner only, in that order.
- [ ] It never returns `enrolledUsersList` or another attendee's data.
- [ ] The existing keys and the legacy `/user/dashboard` page work as before.
- [ ] `enrolledUsersList.userId` is indexed.
- [ ] Tests 1–6 above pass in the existing integration suite.

## Blocked by

- [W3](./03-enroll-in-webinar.md): Seats with `userId`.
