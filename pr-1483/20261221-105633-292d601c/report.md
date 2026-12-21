## Unslop QA: before / after (local stack)

| Screen | Before | After |
|---|---|---|
| Checkout, desktop | ![before](screenshots/before-checkout-desktop.png) | ![after](screenshots/after-checkout-desktop.png) |
| Checkout, mobile | ![before](screenshots/before-checkout-mobile.png) | ![after](screenshots/after-checkout-mobile.png) |
| Payment status, desktop | ![before](screenshots/before-status-desktop.png) | ![after](screenshots/after-status-desktop.png) |
| Payment status, mobile | ![before](screenshots/before-status-mobile.png) | ![after](screenshots/after-status-mobile.png) |
| Course landing, desktop | ![before](screenshots/before-landing-desktop.png) | ![after](screenshots/after-landing-desktop.png) |
| Course landing, mobile | ![before](screenshots/before-landing-mobile.png) | ![after](screenshots/after-landing-mobile.png) |

Extra after-only checks:

- Coupon input focus ring (mobile): ![focus](screenshots/after-checkout-mobile-focus.png)
- Dark checkout variant (On Campus, mobile; pricing error is only missing local plan data): ![dark](screenshots/after-checkout-oncampus-mobile.png)

Checks: `turbo lint check-types` for platform and components (0 errors); vitest on 7 checkout/Shiksha suites (31 passed); prettier clean.
