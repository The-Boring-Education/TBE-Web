---
status: accepted
---

# One analytics module, one snake_case event catalog, server-confirmed revenue

All product analytics go through `@tbe/analytics`: a typed catalog of snake_case GA4 events (GA4 recommended names where they exist), one GA bootstrap mounted once per app with a hardcoded `app_id`, a `source` param naming the component that fired the event, a funnel registry served by the admin API through GA4's `runFunnelReport`, and a server-side `purchase` sent via the Measurement Protocol when a payment moves to SUCCESS. We chose this over keeping the Sprint 40 setup (registry in `@tbe/constants`, helpers in `@tbe/utils`, a legacy `{ action, category, label, value }` hook) because an [audit](../analytics/AUDIT.md) showed its data could not be trusted: page views were inflated by per-component hooks, metadata was lost in object-valued params, origin was missing from page views, and checkout had no events at all.

## Consequences

- Event names changed from UPPER_CASE to snake_case. Pre-change GA data is not continuous with the new names; the audit lists the mapping. We accepted the break because the old data was already inflated and missing params.
- A typo or an ad-hoc event name no longer compiles: `trackEvent` only takes catalog names with their declared flat params.
- `purchase` is counted from the API, not the browser, so revenue survives closed tabs and ad blockers; the browser's GA client/session ids are stored on the Payment so the event keeps campaign attribution.
- The GA4 property needs one-time setup (custom dimensions `app_id`/`source`, history-based page views off, a Measurement Protocol secret) — see the [analytics README](../analytics/README.md).
- `trackEvent` is the single dispatch point, so adding a second provider (e.g. the PostHog sink proposed in draft #1283) is a change inside the module, not at call sites.
