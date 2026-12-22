---
status: accepted
---

# A Fake Payment Gateway exists for full-stack tests, and is refused in production

The API can run with a **Fake Payment Gateway** (`PAYMENT_GATEWAY=fake`), a `PaymentGateway` implementation with its own hosted checkout page. That page has Pay and Fail buttons, which send signed webhooks to the real webhook route. Full-stack Playwright tests use it to buy courses through the real Admin, API and Platform without real money. Selecting it throws in any production build (`NODE_ENV=production`, whatever the host), and its page returns 404 unless it's selected.

We chose this because:

- **The journey we most need to prove crosses every app:** an admin creates a course, then a learner buys and learns. Mocking Platform's API calls in the browser (today's E2E) can't catch a broken contract between Admin, API and Platform.
- **Cashfree's sandbox can't run in CI.** Its hosted page needs a person or a fragile page script, its webhooks can't reach a CI runner, and it adds an external dependency to every PR.
- **#1412 already puts Cashfree behind a `PaymentGateway` interface,** with a fake for unit tests. A fake that also has a page and real webhooks exercises everything except Cashfree's own servers, including signature checks, `settleOrder`, fulfillment and the status page's refresh.

## Considered options

- **Mock the payment API calls in the browser:** cheap, but it skips webhooks, settlement and fulfillment, which are exactly where payment bugs live.
- **A test-only "mark order paid" admin endpoint:** simpler, but it bypasses the webhook and signature path, and it's an endpoint that unlocks content, living in production code.
- **The Cashfree sandbox in CI:** the most realistic option, but slow, flaky and unreachable for webhooks. Kept as a manual check: one ₹1 sandbox purchase on Dev before each Production release of payment changes.

## Consequences

- Production safety rests on one guard, the gateway selection refusing `fake` whenever `NODE_ENV=production` (so it fails closed on any host, and Vercel previews can't use it either), plus the hosted page answering 404 unless the fake is selected. Both are unit-tested, and `PAYMENT_GATEWAY` must never be set in Production or Dev environments.
- The fake signs webhooks with `FAKE_GATEWAY_SECRET` using Cashfree's HMAC scheme, so the webhook route has no test-only branch.
- The full-stack workflow needs a MongoDB service and three dev servers, so it runs only on PRs touching course, payment, coupon or admin-course paths, and nightly, not on every PR.
- Real Cashfree behaviour (card failures, delayed settlement) is covered only by the manual sandbox check and #1412's unit tests.
