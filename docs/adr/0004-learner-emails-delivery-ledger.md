---
status: accepted
---

# Learner Emails are claimed in a Delivery Ledger before sending, and scheduled by GitHub Actions

Every Learner Email is written to a Delivery Ledger under a unique, deterministic key (e.g. `COMPLETION_EMAIL:<learner>:COURSE:<courseId>`, `DAILY_NUDGE:<learner>:2026-12-06`) **before** it is handed to the email service, generalising the claim-before-send pattern Period Close already uses. We chose at-most-once over at-least-once delivery because a duplicate or runaway motivational email costs more than an occasional lost one: spam complaints damage the sending domain that login, payment and enrollment emails share. Scheduled Emails are driven by GitHub Actions cron calling a secret-protected, resumable batch endpoint, the same mechanism as Period Close. Triggered Emails are sent inline in the request that caused them, never fire-and-forget, because Vercel may freeze a function after the response and silently drop un-awaited work.

## Considered options

- **Managed queue/scheduler (Upstash QStash, Inngest):** exact timing and built-in retries, but a new vendor, new secrets and a new failure mode for a few thousand emails a day.
- **Vercel Cron:** the API project has no cron configuration and plan limits may apply; GitHub Actions already runs Period Close.
- **Fire-and-forget sends (how enrollment emails work today):** no added latency, but sends can be dropped when Vercel freezes the function.

## Consequences

- If a process dies between claim and send, that one email is lost. Only sends the email service clearly rejected are retried, on the next scheduled run within 24 hours. Timeouts are never retried because the service may already have accepted the email.
- A unique per-learner, per-IST-day index on Scheduled Email ledger entries enforces "at most one Scheduled Email per day" in the database, with no application locks.
- Scheduled timing is approximate: GitHub Actions cron can lag by 10–30 minutes.
- The ledger doubles as the audit trail: sent, skipped and failed counts per kind per run.
