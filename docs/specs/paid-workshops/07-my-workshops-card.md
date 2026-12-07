# W7: My workshops card

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 4

## Parent

Index: [README](./README.md). Contracts: [00-contracts.md](./00-contracts.md).

## What to build

Show learners their workshops on the dashboard they actually use, with a one-tap way to join.

- **Where:** the Learn dashboard at `/learn`, near the top, where a learner sees it without scrolling on desktop. It's the page signed-in learners land on and the one the avatar menu's Dashboard link opens. (`/dashboard` is a 404 on Platform, and `/user/dashboard` is a legacy page that learners no longer reach.)
- **When:** only for learners with at least one entry in `enrolledWebinars` (W6). Everyone else sees nothing: no empty state, and no spinner while loading, since most learners have no workshops.
- **Each workshop shows:**
  - its title and its kind ("Workshop" or "Cohort");
  - its date and time in IST, e.g. "Sun, Dec 20, 2026 · 7:00 PM IST" ([§8](./00-contracts.md#8-urls-dates-and-times));
  - a **Join** button to `joiningLink`, or a disabled **Link coming soon** when there isn't one yet;
  - a **Community** button to `communityUrl`, when there is one.
- **Links** open in a new tab with `rel="noopener noreferrer"`.
- **Component:** a new `MyWorkshopsCard` in `@tbe/components`, with its props in `@tbe/interface` and exported from the package index.
- **Data:** `useQuery` from `@tbe/query` with the key `["user-dashboard", userId]`, which the legacy page already uses, and a five-minute `staleTime`, calling the dashboard API through `sendRequest`.
- **Errors:** a failed request renders nothing and never breaks the rest of `/learn`.
- **Fresh after buying:** when `/payment/status` sees a `SUCCESS` order, it invalidates `["user-dashboard"]`. A learner who continues to `/learn` in the same session, which is always the case for a ₹0 order, then sees the new workshop without reloading.

### IST formatting

Write one small formatter for "date · time IST" that passes `timeZone: "Asia/Kolkata"` for both parts. Don't reuse `formatDate` as it is: it formats the date in the runtime's time zone, so a 00:30 IST session shows the previous day in any non-IST browser or on a UTC server.

### Tests to write

Unit tests render the card with fixed data.

1. The formatter turns `2026-12-21T00:30:00+05:30` into "Mon, Dec 21, 2026 · 12:30 AM IST", the IST day, not the UTC day (Dec 20).
2. A workshop shows its title, "Workshop", and its formatted IST date and time. A cohort shows "Cohort".
3. **Join** links to `joiningLink` with `target="_blank"` and `rel="noopener noreferrer"`.
4. Without `joiningLink`, a disabled **Link coming soon** and no link.
5. **Community** appears only when `communityUrl` is set.
6. An empty list, a loading query and a failed query each render nothing.
7. The payment status page invalidates `["user-dashboard"]` when the order is `SUCCESS`, and not otherwise.

## Acceptance criteria

- [ ] On `/learn`, a learner who holds at least one Seat sees **My workshops** with each workshop's title, kind, date and time in IST, **Join**, and **Community** when set.
- [ ] Learners without workshops see no card, empty state or spinner.
- [ ] Without a joining link, **Join** is replaced by a disabled **Link coming soon**.
- [ ] After a successful purchase, including a ₹0 one, continuing from the status page to `/learn` shows the new workshop without a reload.
- [ ] Loading and errors never break `/learn`.
- [ ] Checked by hand on Dev at desktop (1440×900) and mobile (390×844) sizes.
- [ ] Tests 1–7 above pass in the existing unit suite.

## Blocked by

- [W6](./06-dashboard-api.md): `enrolledWebinars` in the dashboard API.
