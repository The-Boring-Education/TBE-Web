## 🤖 Local QA: Shiksha Paid Courses C15: Run checkout on a local test gateway

**Verdict: ✅ Ready.** The test gateway is off unless you switch it on, and when it's on a paid course goes checkout → test page → Pay → confirmed, with the purchase and access in the database.

|           |                                                                                           |
| --------- | ----------------------------------------------------------------------------------------- |
| **Build** | `feat/shiksha-paid-courses/c15-fake-gateway` at 925e187                                   |
| **Stack** | Local Mongo, API, Platform. Default config (Cashfree sandbox), then `PAYMENT_GATEWAY=fake` |
| **Data**  | Two paid clones of a real course: `qa-c15-paid` (₹499), `qa-c15-paid-b` (₹299)             |
| **Users** | `qa-learner@tbe.local` (not admin)                                                        |

### Recordings

| Pay on the test page                                     | Fail, then Pay                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| [![pay](videos/01-fake-pay.gif)](videos/01-fake-pay.mp4) | [![fail](videos/02-fake-fail-then-pay.gif)](videos/02-fake-fail-then-pay.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Test page off by default: `GET`/`POST /payment/fake/checkout` answer 404 "Checkout not found", even for a real order id | ✅ |
| 2 | Default checkout still uses Cashfree: create-order returns a `sandbox.cashfree.com` link, `/checkout` loads the Cashfree SDK | ✅ |
| 3 | Pay on the test page: `/checkout` → test page → Pay → PAYMENT CONFIRMED; payment `SUCCESS`, gateway `FAKE`, fulfillment `DONE`, one enrollment, access `PURCHASE` | ✅ |
| 4 | Fail then Pay on the same order: "Payment was not completed" with `FAILED`, then Pay flips it to `SUCCESS` with one enrollment | ✅ |
| 5 | Production guard and signatures: forged webhook gets 401 and the order stays `PENDING`; the PR's 63 unit + integration tests pass, incl. every payment route refusing fake under `NODE_ENV=production` | ✅ |

### Findings

None.

### Follow-ups (not in scope)

- The production guard is covered by unit tests only; running the API with `NODE_ENV=production` needs a build, so it wasn't run live.
- The full-stack Playwright smoke (`test:e2e:fullstack`) wasn't run here; the same two journeys were done by hand above.

<details><summary>All screenshots</summary>

![](screenshots/1-fake-page-off-by-default.png)
![](screenshots/2-checkout-default-cashfree.png)
![](screenshots/3a-fake-hosted-page.png)
![](screenshots/3b-payment-confirmed.png)
![](screenshots/4a-payment-failed.png)
![](screenshots/4b-pay-after-fail.png)

</details>
