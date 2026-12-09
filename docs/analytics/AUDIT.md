# Tracking & funnel audit — December 2026

Scope: every app in the monorepo, `packages/*`, and the GA4 reporting API. Result: tracking moved into `@tbe/analytics` ([README](./README.md)). This file records what was wrong, so reports from before the change are read with the right caveats.

## Findings

| #   | Severity | Finding                                                                                                                                                                                                                                                           | Fix                                                                                             |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | Critical | **`page_view` inflated.** `useAnalytics()` was an alias of the app-shell hook, so ~20 components each fired a page view on mount and added another route listener. `setAnalyticsUser()` called `gtag('config')`, which sends yet another page view.               | One shell per app; one `page_view` per URL; User-ID via `gtag('set')`; `send_page_view: false`. |
| 2   | Critical | **Event metadata lost.** ~25 legacy calls sent `value: { userId, courseId, … }`. GA4 drops object params, so course/sheet/project ids never reached GA.                                                                                                           | Typed, flat params per event; runtime sanitiser drops objects.                                  |
| 3   | Critical | **No revenue funnel.** Checkout and payment fired nothing.                                                                                                                                                                                                        | `begin_checkout` → `add_payment_info` → server-side `purchase`, plus `checkout_payment_failed`. |
| 4   | High     | **Origin unreliable.** `page_view` (sent through `config`) carried no `app_id`, and `app_id` depended on a per-deploy env var.                                                                                                                                    | `app_id` hardcoded per shell and set with `gtag('set')`; `source` param on every event.         |
| 5   | High     | **Double-counted actions.** `QuestionLink` fired `QUESTION_START` twice; chapter opens fired from `ChapterLink` and the page; enrollments fired directly and again inside `triggerGamifiedAction`; login buttons fired `USER_LOGIN` (on click) and `LOGIN_CLICK`. | Each action fires once, from one place.                                                         |
| 6   | High     | **Onboarding GA likely ignored.** Its `gtag` stub pushed arrays onto `dataLayer`; gtag.js only processes `arguments` objects. `setAnalyticsUser` also never ran there (it read a `NEXT_PUBLIC_*` id).                                                             | Single bootstrap in `initAnalytics` (pushes `arguments`); measurement id passed explicitly.     |
| 7   | High     | **Quiz funnel dead.** `QUIZ_SESSION_*` lived in `quizService` (`@tbe/utils/quiz`), which no app uses; the live quiz players fired nothing.                                                                                                                        | `quiz_start` / `quiz_complete` on the platform quiz player and the Learn quiz space.            |
| 8   | Medium   | **PII sent to GA.** Recruiter tracking sent the contact's name and company; prep-log/challenge events sent user-entered titles. GA's terms forbid PII.                                                                                                            | Removed; ids only.                                                                              |
| 9   | Medium   | **Registry bypassed.** Strings like `DSA_QUESTION_COMPLETED`, `DSA_SHEET_PROGRESS`, `COUPON_APPLIED as any` weren't in the registry; three overlapping legacy type sets (`@tbe/types` ×2, `@tbe/interface`).                                                      | `trackEvent` accepts catalog names only; legacy types deleted.                                  |
| 10  | Medium   | **Dead / ghost events.** `dsa_question_view`, `skill_add/remove`, `trackCourseView`, `trackQuiz*` were documented but never fired.                                                                                                                                | Wired where useful (`dsa_question_view`), otherwise removed from the catalog.                   |
| 11  | Medium   | **Four GA bootstraps** (`@tbe/utils`, onboarding, and two unused inline `googleAnalyticsScript` constants).                                                                                                                                                       | One: `initAnalytics`.                                                                           |
| 12  | Low      | Auth callback URLs (`?code=…`) reached GA in `page_location`; registry comment claimed snake_case while values were UPPER_CASE; contributor app had no GA.                                                                                                        | Sensitive query params redacted; snake_case catalog; contributor tracked.                       |

## Name changes (for comparing with pre-change GA data)

GA4 is case-sensitive; data before this change uses the old names. Old counts for page views and the duplicated actions above are inflated.

| Old                                                             | New                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| `UI_CLICK`, `UI_FORM_SUBMIT`                                    | `ui_click`, `ui_form_submit` (`surface` param → `source`)      |
| `LOGIN_CLICK`, `LOGIN_REDIRECT_CLICK`, `SIGNUP_CLICK`           | `login_click`, `login_redirect_click`, `signup_click`          |
| `USER_LOGIN` (fired on click)                                   | removed — use `login_click`                                    |
| `LOGIN_SUCCESS`, `SIGNUP_SUCCESS`, `LOGOUT`                     | `login`, `sign_up`, `logout`                                   |
| `USER_ACTIVATED`                                                | `user_activated`                                               |
| `ONBOARDING_NEXT`, `ONBOARDING_PREVIOUS`                        | `onboarding_step_next`, `onboarding_step_back`                 |
| `ONBOARDING_SUBMIT/COMPLETE/ERROR`                              | `onboarding_submit/complete/error`                             |
| `COURSE_ENROLL`, `COURSE_CHAPTER_START/COMPLETE`                | `course_enroll`, `course_chapter_start/complete`               |
| `CERTIFICATE_GENERATED` (course completion)                     | `course_complete`                                              |
| `CERTIFICATE_GENERATED` (webinar), `CERTIFICATE_DOWNLOAD`       | `certificate_generate`, `certificate_download`                 |
| `INTERVIEW_SHEET_ENROLL/COMPLETE`                               | `interview_sheet_enroll/complete`                              |
| `INTERVIEW_SHEET_PROGRESS`, `DSA_SHEET_PROGRESS`                | `question_uncomplete` (un-tick) / `question_star` (star)       |
| `QUESTION_START`, `QUESTION_COMPLETE`, `DSA_QUESTION_COMPLETED` | `question_start`, `question_complete`                          |
| `PROJECT_ENROLL/COMPLETE`, `PROJECT_CHAPTER_COMPLETE`           | `project_enroll/complete`, `project_chapter_complete`          |
| `PROJECT_PROGRESS`                                              | `project_chapter_uncomplete`                                   |
| `QUIZ_RESULTS_VIEW`                                             | `quiz_results_view` (+ new `quiz_start`, `quiz_complete`)      |
| `PREP_LOG_*`, `CHALLENGE_*`, `RECRUITER_CONTACT_*`              | lowercase equivalents                                          |
| `SHARE_RESOURCE`, `RESUME_SHARE`                                | `share` with `content_type` `resource` / `resume`              |
| `FEEDBACK_SUBMITTED`                                            | `feedback_submit`                                              |
| `POINTS_EARNED`, `LEVEL_UP`                                     | `points_earned`, `level_up`                                    |
| `SITE_SEARCH_OPENED` (`source`), `SITE_SEARCH_RESULT_CLICKED`   | `site_search_open` (`open_method`), `site_search_result_click` |
| `COUPON_APPLIED`                                                | `coupon_apply`                                                 |
| `RESUME_BUILDER_COMPLETE`, `DSA_QUESTION_VIEW`, `search`        | `resume_builder_complete`, `dsa_question_view`, `search`       |

## Follow-ups (not in this change)

- tbe-admin: render `type=funnels` / `type=funnel` (the API is ready).
- Apply the [GA4 property setup](./README.md#ga4-property-setup-one-time) checklist — custom dimensions `app_id` and `source` are required for funnel breakdowns.
- Draft PR #1283 plans a PostHog sink; `trackEvent` in `@tbe/analytics` is now the single place to fan out to it.
