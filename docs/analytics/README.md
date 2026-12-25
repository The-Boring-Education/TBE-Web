# Analytics & funnels

Everything TBE sends to Google Analytics 4 goes through one module: **`@tbe/analytics`** (`packages/analytics`). It owns the event catalog, the GA bootstrap, origin context, funnels and server-side events. No app talks to `window.gtag` directly.

Audit that led to this design: [AUDIT.md](./AUDIT.md). Decision record: [ADR 0006](../adr/0006-analytics-module-and-event-catalog.md).

## How it fits together

```mermaid
flowchart LR
  subgraph Browser["Every TBE app"]
    shell["App shell (once)\nuseTracking / AnalyticsWrapper / useAnalyticsShell"]
    calls["Components\ntrackEvent(ANALYTICS_EVENTS.X, params)"]
    clicks["Delegated ui_click / ui_form_submit"]
  end
  api["apps/api\nsendServerEvent (Measurement Protocol)"]
  ga["GA4 property\n(one, shared)"]
  admin["/api/v1/admin/growth-analytics\nmau · activation · retention · funnel"]
  shell --> ga
  calls --> ga
  clicks --> ga
  api --> ga
  ga --> admin
```

| Entry point                            | Use it for                                                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `@tbe/analytics`                       | `trackEvent`, `ANALYTICS_EVENTS`, `ANALYTICS_FUNNELS`, `identifyUser`, `getAnalyticsClientIds`, `queueAuthEvent`, DOM attributes |
| `@tbe/analytics/react`                 | `useAnalyticsShell` — mount once per app (framework-agnostic)                                                                    |
| `@tbe/analytics/server`                | `sendServerEvent` — server-side events from `apps/api` (GA4 Measurement Protocol)                                                |
| `@tbe/hooks` → `useTracking`           | Pages Router adapter for `useAnalyticsShell` (`_app.tsx`)                                                                        |
| `@tbe/components` → `AnalyticsWrapper` | App Router adapter for `useAnalyticsShell` (root providers)                                                                      |

## Tracking an event

```ts
import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";

trackEvent(ANALYTICS_EVENTS.COURSE_ENROLL, {
  course_id: course._id,
  course_name: course.name,
  source: "course_hero",
});
```

- `trackEvent` only accepts names from the catalog, and each event has a typed, **flat** params shape — a typo or a nested object fails type-checking.
- It never throws and no-ops when GA is not configured or on the server.
- Do **not** call `useTracking` / `useAnalyticsShell` inside components; the shell is mounted exactly once per app.
- Never send user-entered text or personal data (names, emails, phone numbers) — GA's terms forbid PII.

### Adding a new event

1. Add it to `ANALYTICS_EVENTS` in `packages/analytics/src/events.ts` (snake_case; prefer a [GA4 recommended event](https://support.google.com/analytics/answer/9267735) name when one fits).
2. Give it a params shape in `AnalyticsEventParamsMap` (TypeScript forces this).
3. Add it to the catalog table below. If it is a funnel step, add it to `ANALYTICS_FUNNELS`.

## Origin: where an event came from

| Param                              | Set by                                                                                    | Meaning                                                                                                                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app_id`                           | Automatic (hardcoded in each app shell)                                                   | Which product: `platform`, `prep-yatra`, `dsayatra`, `oncampus`, `resume-yatra`, `techyatra`, `resources`, `onboarding`, `contributor`, or `api` for server events |
| `page_path`                        | Automatic                                                                                 | Path (no query string) the event fired on                                                                                                                          |
| `source`                           | Caller (`source: "checkout_page"`) or the nearest `data-tbe-surface` for delegated clicks | The component/surface that fired it — a stable snake_case id                                                                                                       |
| User-ID                            | Automatic after sign-in (`gtag('set')`)                                                   | Joins events across apps and devices                                                                                                                               |
| Session source / medium / campaign | GA4 native                                                                                | Marketing origin (UTMs, referrer). The server `purchase` joins the buyer's session via the GA ids captured at checkout                                             |

For delegated clicks, wrap an area in `<AnalyticsSurface surface="pricing_card">` (or set `data-tbe-surface`) and every click inside gets `source: "pricing_card"`.

## Event catalog

Source of truth: [`packages/analytics/src/events.ts`](../../packages/analytics/src/events.ts).

| Event                                                                                                          | Fired from                                                       | Key params                                                                                     |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `page_view`                                                                                                    | App shell, once per URL                                          | `page_path`, `page_location` (auth secrets redacted), `page_title`, `page_referrer`            |
| `ui_click` / `ui_form_submit`                                                                                  | Delegated listeners                                              | `element_tag`, `element_id`, `click_label`, `link_href`, `is_outbound`, `source` / `form_name` |
| `login_click`, `login_redirect_click`, `signup_click`                                                          | Login buttons/cards, gated resources                             | `method`, `label`, `content_type`                                                              |
| `login`, `sign_up`, `logout`                                                                                   | App shell after the OAuth callback / sign-out                    | `method`                                                                                       |
| `user_activated`                                                                                               | Onboarding completion                                            | `product_id`                                                                                   |
| `onboarding_step_next`, `onboarding_step_back`, `onboarding_submit`, `onboarding_complete`, `onboarding_error` | `useOnboarding`                                                  | `product_id`, `step`, `error_message`                                                          |
| `course_enroll`, `course_chapter_start`, `course_chapter_complete`, `course_complete`                          | Course hero, track enrollment, Shiksha learn page                | `course_id`, `chapter_id`                                                                      |
| `interview_sheet_enroll`, `interview_sheet_complete`                                                           | Sheet landing/sheet pages (platform, OnCampus)                   | `sheet_id`, `total_questions`                                                                  |
| `question_start`, `question_complete`, `question_uncomplete`, `question_star`                                  | Question list, sheet pages, DSA sheets                           | `question_id`, `sheet_id`, `topic`, `starred`                                                  |
| `dsa_question_view`                                                                                            | DSA Yatra / OnCampus DSA sheets                                  | `question_id`, `topic`                                                                         |
| `project_enroll`, `project_chapter_complete`, `project_chapter_uncomplete`, `project_complete`                 | Project hero/page                                                | `project_id`, `chapter_id`                                                                     |
| `certificate_generate`, `certificate_download`                                                                 | Webinar page, certificate download                               | `content_type`, `content_id`, `certificate_name`                                               |
| `quiz_start`, `quiz_complete`, `quiz_results_view`                                                             | Platform quiz player, Learn quiz space, results page             | `quiz_id`, `question_count`, `correct_count`, `time_spent_sec`                                 |
| `prep_log_*`, `challenge_*`, `recruiter_contact_*`                                                             | Prep Yatra services                                              | `item_id`, `time_spent_min`, `day`, `hours_spent` (no user-entered text or contact PII)        |
| `resume_builder_complete`                                                                                      | Resume Yatra result screen                                       | `score`                                                                                        |
| `share`                                                                                                        | Resource share button, resume share                              | `method`, `content_type`, `item_id`                                                            |
| `feedback_submit`                                                                                              | Feedback popup / content feedback widget                         | `content_type`, `content_id`                                                                   |
| `points_earned`, `level_up`                                                                                    | Gamification                                                     | `points`, `action_type`, `level`                                                               |
| `site_search_open`, `search`, `site_search_no_results`, `site_search_result_click`                             | Site search                                                      | `open_method`, `search_term`, `result_count`, `result_rank`                                    |
| `coupon_apply`                                                                                                 | Sheet landing coupon                                             | `coupon`, `item_id`                                                                            |
| `view_item`                                                                                                    | Public Shiksha course landing (not admin preview)                | GA4 ecommerce: `currency`, `value`, `items[]` (one course, not individual projects)            |
| `begin_checkout`, `add_payment_info`, `checkout_payment_failed`                                                | Platform checkout                                                | GA4 ecommerce: `currency`, `value`, `coupon`, `items[]`                                        |
| `purchase`                                                                                                     | **Server** — payment webhook / order-status on PENDING → SUCCESS | `transaction_id`, `value`, `currency`, `items[]`                                               |

## Funnels

Defined once in [`packages/analytics/src/funnels.ts`](../../packages/analytics/src/funnels.ts) as `ANALYTICS_FUNNELS`:

| Funnel id         | Steps                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `activation`      | `login_click` → `sign_up` → `onboarding_submit` → `user_activated`                             |
| `checkout`        | `begin_checkout` → `add_payment_info` → `purchase`                                             |
| `course`          | `course_enroll` → `course_chapter_start` → `course_chapter_complete` → `course_complete`       |
| `interview_sheet` | `interview_sheet_enroll` → `question_start` → `question_complete` → `interview_sheet_complete` |
| `project`         | `project_enroll` → `project_chapter_complete` → `project_complete`                             |
| `quiz`            | `quiz_start` → `quiz_complete` → `quiz_results_view`                                           |
| `dsa_practice`    | `dsa_question_view` → `question_complete`                                                      |
| `site_search`     | `site_search_open` → `search` → `site_search_result_click`                                     |

**Admin API** (admin auth required):

```bash
# list funnels + allowed breakdowns (no GA call)
GET /api/v1/admin/growth-analytics?type=funnels
# run one (closed funnel via GA4 Data API runFunnelReport)
GET /api/v1/admin/growth-analytics?type=funnel&funnel=checkout&period=30d
# split by product or by component
GET /api/v1/admin/growth-analytics?type=funnel&funnel=checkout&period=30d&breakdown=app_id
```

Response: `{ funnel, name, period, steps: [{ step, label, event, users, completionRate, abandonments, abandonmentRate }], conversionRate, breakdown?: { dimension, segments: [{ value, steps, conversionRate }] } }`. Rates are percentages. `period` is `7d`, `30d`, `90d` or `365d`. The existing `mau`, `activation` and `retention` types are unchanged.

To add a funnel: add an entry to `ANALYTICS_FUNNELS` whose steps are catalog events that are actually fired; the API serves it immediately. For ad-hoc analysis in GA: **Explore → Funnel exploration** with the same steps, broken down by **App ID** or **Source**.

## Server-side events

`apps/api` sends `purchase` through `sendServerEvent` (`@tbe/analytics/server`) when a payment moves to SUCCESS — the only reliable revenue signal, since the browser can close before the status page loads. The checkout page sends the browser's GA `client_id` / `session_id` with create-order; they are stored on the Payment (`analyticsClientId`, `analyticsSessionId`) so the server event joins the buyer's session and campaign. Cashfree webhook retries don't re-send (only the PENDING → SUCCESS transition does), and GA4 also de-duplicates `purchase` by `transaction_id`.

## GA4 property setup (one-time)

1. **Custom dimensions** — Admin → Data display → Custom definitions → Create, scope **Event**: `app_id` ("App ID") and `source` ("Source"). Funnel breakdowns need both.
2. **User-ID** — Admin → Data collection → turn User-ID on; Reporting identity → Blended.
3. **Key events** — mark `sign_up`, `user_activated` and `purchase` as key events.
4. **Enhanced measurement** — on the web stream, turn **off** "Page changes based on browser history events". The app shell sends SPA page views itself; leaving it on double-counts.
5. **Unwanted referrals** — add `theboringeducation.com` so moving between TBE subdomains doesn't start a new "referral" session.
6. **Measurement Protocol secret** — web stream → Measurement Protocol API secrets → Create; set it as `GA4_API_SECRET` on `apps/api`.

Verify in **Admin → DebugView**: events carry `app_id` and `source`, there is one `page_view` per navigation, and `purchase` arrives with `app_id = api`.

## Environment variables

| Variable                   | Where                             | Purpose                                                                     |
| -------------------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `NEXT_PUBLIC_ANALYTICS_ID` | Every Next.js app (same `G-XXXX`) | GA4 measurement id                                                          |
| `VITE_ANALYTICS_ID`        | onboarding (Vite)                 | GA4 measurement id                                                          |
| `GA4_API_SECRET`           | `apps/api`                        | Measurement Protocol secret for server events (`purchase`); unset = skipped |
| `GA4_MEASUREMENT_ID`       | `apps/api` (optional)             | Defaults to `NEXT_PUBLIC_ANALYTICS_ID`                                      |
| `GA4_PROPERTY_ID`          | `apps/api`                        | Numeric property id for the Data API (admin reports)                        |
| `GA4_SERVICE_ACCOUNT_JSON` | `apps/api`                        | Service-account key (one-line JSON) with Viewer access to the property      |

`NEXT_PUBLIC_TBE_APP_ID` / `VITE_TBE_APP_ID` are no longer used — each app shell hardcodes its `app_id`.

### Getting `GA4_PROPERTY_ID` and `GA4_SERVICE_ACCOUNT_JSON`

1. GA4 → Admin → Property settings → copy the numeric **Property ID**.
2. Google Cloud Console → enable **Google Analytics Data API** → IAM → Service Accounts → create one → Keys → Add key (JSON). Never commit it.
3. GA4 → Admin → Property access management → add the service account's `client_email` as **Viewer**.
4. Set `GA4_SERVICE_ACCOUNT_JSON` to the key as one line (`jq -c . key.json`).
5. Check: `curl -H "x-admin-secret: $ADMIN_SECRET" "http://localhost:3004/api/v1/admin/growth-analytics?type=funnels"` returns the funnel list; `type=funnel&funnel=checkout` returns data (or `503` when GA4 is not configured).
