## 🤖 Local QA: feat(analytics): one analytics module, event catalog, funnels and server-side purchase

**Verdict: ⚠️ Ready after 1 fix.** Page views, login identity, the checkout funnel and the server-side `purchase` all fire once with `app_id`, but `page_location` was cut at 100 characters, which dropped `utm_*` campaign params from long landing URLs. Fixed in 53b81182.

|           |                                                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Build** | `feat/analytics-module` at e75a9ca, fix in 53b81182                                                                                                   |
| **Stack** | Local Mongo, API, Platform. GA set to a dummy id `G-QALOCAL01`: gtag.js blocked in the browser (events read from `window.dataLayer`), API Measurement Protocol calls caught on the Mac, nothing sent to Google |
| **Data**  | Three paid copies of real interview sheets (₹499 / ₹299 / ₹199), a 100% coupon `QAFREE1434`                                                          |
| **Users** | `qa-learner@tbe.local`, `qa-admin@tbe.local` (admin)                                                                                                  |

### Recordings

| Page views across navigation | Checkout to purchase | page_location fix |
| --- | --- | --- |
| [![01](videos/01-page-views.gif)](videos/01-page-views.mp4) | [![02](videos/02-checkout.gif)](videos/02-checkout.mp4) | [![03](videos/03-page-location-fix.gif)](videos/03-page-location-fix.mp4) |

### Results

| # | Check | Result |
| - | ----- | ------ |
| 1 | Page views: home → explore → sheet → back → forward on platform sends exactly one `page_view` per URL, each with `app_id: platform`; `config` has `send_page_view: false` ([shot](screenshots/01a-page-views.png)) | ✅ |
| 2 | Sign-in: user id is attached with `gtag('set', {user_id})`, not `config`; a queued OAuth login sends one `login` (`method: google`) and is cleared from sessionStorage | ✅ |
| 3 | Checkout funnel: `begin_checkout` once on load (not again when a coupon is applied), `add_payment_info` (`payment_type: coupon`) on pay, then the API sends one `purchase` with `app_id: api`, the order id as `transaction_id`, and the browser's client and session ids ([shot](screenshots/02a-checkout-begin.png), [shot](screenshots/02b-checkout-funnel.png)) | ✅ |
| 4 | Payment data: `analyticsClientId` / `analyticsSessionId` saved on the Payment; malformed ids (`<script>`, `{"$gt":""}`) are dropped and `purchase` falls back to `server.<userId>`; 3 orders → 3 `purchase` calls, none repeated by status polling | ✅ |
| 5 | `GET /api/v1/admin/growth-analytics`: logged out 401, learner 403, admin `type=funnels` 200 with the 8 funnels, bad `funnel` / `breakdown` 400 with the allowed values, `type=funnel` 503 "GA4 analytics is not configured" locally | ✅ |
| 6 | Long landing URLs keep their campaign params in `page_location` ([before](screenshots/03a-page-location-before.png), [after](screenshots/03b-page-location-after.png)) | ✅ after fix |

### Findings (fixed in 53b81182)

| # | Severity | What QA saw | Fix | Regression test |
| - | -------- | ----------- | --- | --------------- |
| 1 | High | `sanitizeParams` cut every string param to 100 characters, including `page_location`. `/interview-prep/explore?utm_source=instagram&utm_medium=reel&utm_campaign=december-launch-week` reached GA as `…utm_campaign=decem`, and the checkout's `&coupon=QAFREE1434` as `&coupon`. GA4 takes campaign attribution from `page_location`, so long landing URLs lose it. | Page params use GA4's own limits: `page_location` 1000, `page_referrer` 420, `page_title` 300; everything else stays at 100 | `unit/analytics/analytics.test.ts` "keeps the full page_location so campaign params past 100 characters reach GA" (red without the fix) |

| Before | After |
| ------ | ----- |
| ![before](screenshots/03a-page-location-before.png) | ![after](screenshots/03b-page-location-after.png) |

### Follow-ups (not in scope)

- After a free interview-sheet order, `/payment/status` sends the learner to `/dashboard`, which is a 404 on platform (`checkout.tsx` `defaultNext`, unchanged by this PR).
- `begin_checkout` / `add_payment_info` items use the product label (`Interview Sheet`) as `item_name`, not the sheet's name.
- On a full page load the `user_id` `set` can land after the first `page_view`, so that one hit has no User-ID.
- Not checked here: a real Cashfree sandbox payment (`checkout_payment_failed`, webhook `purchase`), and `type=funnel` against a real GA4 property. Both are covered by unit tests.

<details><summary>All screenshots</summary>

![](screenshots/01a-page-views.png)
![](screenshots/02a-checkout-begin.png)
![](screenshots/02b-checkout-funnel.png)
![](screenshots/03a-page-location-before.png)
![](screenshots/03b-page-location-after.png)

</details>
