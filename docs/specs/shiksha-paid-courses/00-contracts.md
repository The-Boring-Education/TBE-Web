# Shiksha Paid Courses: shared contracts

Index: [README](./README.md) · PRD: [shiksha-paid-courses.md](../../prd/shiksha-paid-courses.md) · Decisions: [ADR 0007](../../adr/0007-mini-projects-are-course-steps.md), [ADR 0008](../../adr/0008-fake-payment-gateway.md) · Glossary: [CONTEXT.md](../../../CONTEXT.md) · Payments guide: `docs/payments.md` (added by #1412)

Every name and shape that more than one slice uses is defined here, once. Slice specs link to these sections instead of redefining them. Each section says which slice introduces it. If a slice needs to change a contract, it changes it here, in the same PR.

The payment contracts build on #1412's payments module: `PRODUCT_CATALOG`, `startCheckout`, `settleOrder`, `refreshOrder`, `fulfillPayment`, `PaymentGateway` and `getOptionalUserId`. The names `development` uses before #1412 merges (`PRODUCT_REGISTRY`, `processPostPaymentEnrollment`) are gone after it.

Every amount is **whole rupees** (INR), the same unit as Cashfree's `order_amount` and the existing `Course.price`.

## 1. Names

```ts
type CourseStepType = "CHAPTER" | "MINI_PROJECT"; // C9 (CHAPTER is implied before C9)
type StepContentFormat = "MARKDOWN" | "MDX"; // C7
type StepAccess = "OPEN" | "LOCKED"; // C1
type FullAccessReason = "FREE_COURSE" | "PURCHASE" | "ENROLLED_WHILE_FREE"; // C1
type CourseThemeId = "aurora" | "sunset" | "forest" | "midnight" | "candy"; // C11 (final list set by design)
type CouponDiscountType = "PERCENT" | "FLAT"; // C5
type LandingSectionId =
  | "hero"
  | "why"
  | "who"
  | "build"
  | "curriculum"
  | "outcomes"
  | "testimonials"
  | "faq"
  | "cta"; // C11/C12/C13 (fixed order, this order)
```

#1412's `StartCheckoutResult` refusal reasons are unchanged. C4 uses `ALREADY_OWNED` for a learner who already has Full Access.

| Term (CONTEXT.md) | In code                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Course            | A `Course` document.                                                                                         |
| Course Step       | An entry of `Course.chapters` (the array keeps its name so existing ids, progress and bundles keep working). |
| Chapter           | A step with `type` `CHAPTER` or no `type`.                                                                   |
| Mini Project      | A step with `type: "MINI_PROJECT"`.                                                                          |
| Paid Course       | `isPaidCourse(course)`: `typeof course.price === "number" && course.price > 0`.                              |
| Free Course       | Not a Paid Course.                                                                                           |
| Owner             | Has a `SUCCESS` payment with `productType: "SHIKSHA"` and `productId` equal to the Course `_id`.             |
| Full Access       | [§5](#5-course-access).                                                                                      |
| Free Preview      | A step with `isFreePreview: true`.                                                                           |
| Locked Step       | A step whose `StepAccess` is `LOCKED` for this viewer.                                                       |

`isPaidCourse` and `getCoursePricingError` (the price and crossed-out price rules) live in `@tbe/constants`, so API, Platform and Admin agree; `@tbe/utils` re-exports `isPaidCourse` (C1, moved in C2 because Admin doesn't depend on `@tbe/utils`).

## 2. Course fields

Existing fields are unchanged unless listed here.

| Field              | Type                                       | Rules                                                                                                   | Slice | Public                                                    |
| ------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------- |
| `price`            | integer ≥ 0, or missing                    | Whole rupees. Missing or `0` means Free Course.                                                         | C2    | yes                                                       |
| `compareAtPrice`   | integer, or missing                        | Crossed-out price. Missing, `0`, or ≥ `price`. Ignored for a Free Course.                               | C2    | yes                                                       |
| `isPremium`        | boolean                                    | **Derived**, never written by Admin: set to `isPaidCourse(course)` on every save. Kept for old readers. | C1    | yes                                                       |
| `theme`            | `CourseThemeId`                            | Defaults to the first theme.                                                                            | C11   | yes                                                       |
| `landing`          | `CourseLanding` ([§9](#9-landing-content)) | All parts optional.                                                                                     | C11   | yes                                                       |
| `featuredCouponId` | ObjectId, or `null`                        | Must be an active Coupon that applies to this Course ([§8](#8-coupons)).                                | C6    | no: resolved to `featuredCoupon` ([§8](#featured-coupon)) |
| `contentVersion`   | integer                                    | Incremented on every admin save of the Course or its steps.                                             | C11   | yes                                                       |

## 3. Course Step fields

| Field                | Type                    | Rules                                                                              | Slice | Sent when LOCKED |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------- | ----- | ---------------- |
| `_id`, `key`, `name` | existing                | Unchanged.                                                                         | –     | yes              |
| `type`               | `CourseStepType`        | Defaults to `CHAPTER`.                                                             | C9    | yes              |
| `content`            | string                  | The Chapter body, or the Mini Project brief.                                       | –     | **never**        |
| `contentFormat`      | `StepContentFormat`     | Missing means `MARKDOWN`. New steps created in Admin default to `MDX`.             | C7    | yes              |
| `isFreePreview`      | boolean                 | Defaults to `false`. The first `CHAPTER` of a new Course defaults to `true`.       | C1    | yes              |
| `isOptional`         | boolean                 | Defaults to `true` for `MINI_PROJECT` and `false` for `CHAPTER`.                   | C9    | yes              |
| `durationMinutes`    | integer ≥ 1, or missing | Shown on the curriculum.                                                           | C2    | yes              |
| `requirements`       | string[]                | The Mini Project checklist: 1–20 items, each ≤ 200 characters.                     | C9    | **never**        |
| `starterRepoUrl`     | string                  | Optional `https://github.com/...` URL.                                             | C9    | **never**        |
| `solutionUrl`        | string                  | Optional `https:` URL. Sent only to a learner who has submitted that Mini Project. | C9    | **never**        |

Step order is the array order. Reordering is one atomic write of the whole order through the existing admin `PATCH /api/v1/admin/content-order` with `contentType: "course-chapters"` ([§11](#11-api)).

## 4. Enrollment fields

On the existing `UserCourse` document (enrollment and progress).

| Field                   | Type                            | Rules                                                                                                                                                                                                                                       | Slice |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `enrolledWhileFree`     | boolean                         | Set once at enrollment to `!isPaidCourse(course)`. Never changed. **Missing means `true`**: every enrollment made before C1 was effectively free, so legacy learners keep Full Access from the moment C1 ships. C3 backfills it explicitly. | C1    |
| `chapters[].submission` | `ProjectSubmission`, or missing | Mini Projects only.                                                                                                                                                                                                                         | C9    |

```ts
interface ProjectSubmission {
  repoUrl: string; // https://github.com/<owner>/<repo>[...], ≤ 300 chars
  liveUrl?: string; // https: URL, ≤ 300 chars
  submittedAt: Date; // first submission, never changes
  updatedAt: Date;
}
```

## 5. Course Access

Introduced in C1. A deep module in the API. The decision functions do no I/O, so they unit-test without a database. One loader gathers the facts.

```ts
interface CourseViewer {
  userId: string | null; // from the verified token only (getOptionalUserId)
  isAdmin: boolean; // admin preview sees everything, including DRAFT
}

interface CourseAccessFacts {
  isEnrolled: boolean;
  enrolledWhileFree: boolean;
  isOwner: boolean; // SUCCESS SHIKSHA payment for this Course
}

interface CourseAccess {
  isEnrolled: boolean;
  hasFullAccess: boolean;
  fullAccessReason: FullAccessReason | null;
  stepAccess: (step: CourseStep) => StepAccess;
}

/** Pure. */
decideCourseAccess(course, viewer, facts): CourseAccess;
/** Pure. Removes every "never" field of §3 from LOCKED steps, and solutionUrl unless submitted. */
redactCourseForViewer(course, access, progress?): PublicCourse;
/** Loads facts and returns both. Every course read in the API goes through this. */
loadCourseForViewer({ courseId | slug, viewer, allowEnrolledWhenUnpublished? }): Promise<{ data: PublicCourse } | { error: string; notFound: boolean }>;
// PublicCourse is the course as before (progress merged for enrolled learners) plus `isPaid` and `access: PublicCourseAccess`,
// so existing readers (Platform, Admin, the /learn dashboard) keep working unchanged.
```

Rules:

- **Not enrolled** (including logged out): every step is `LOCKED`, so the viewer gets titles only and **no step content at all**. Free Preview needs enrollment, which is free.
- **Enrolled in a Free Course**: every step is `OPEN`, with reason `FREE_COURSE`.
- **Enrolled in a Paid Course**: Free Preview steps are `OPEN`. Every step is `OPEN` when `isOwner` (reason `PURCHASE`) or `enrolledWhileFree` (reason `ENROLLED_WHILE_FREE`). Otherwise non-preview steps are `LOCKED`.
- **Admin** (an admin token, or a C11 preview token for that course): every step is `OPEN`, and nothing is redacted, including `solutionUrl`. The Admin editor reads courses this way.
- An Owner who isn't enrolled yet (fulfillment pending or failed) is treated as enrolled. C4's fulfillment enrolls them.

`PublicCourseAccess` is `{ isEnrolled, isPaid, hasFullAccess, fullAccessReason, lockedStepIds: string[] }`.

It lives in `apps/api/src/lib/services/shiksha/courseAccess.ts`. The two old read queries (`getCourseBySlugWithUserFromDB`, `getACourseForUserFromDB`) return content unredacted and must not be used by routes.

## 6. Course Progress

Introduced in C9. C1 keeps today's chapter completion but adds the Locked Step check.

```ts
completeStep({ userId, courseId, stepId, isCompleted }): Promise<ProgressResult>; // CHAPTER only
submitMiniProject({ userId, courseId, stepId, repoUrl, liveUrl? }): Promise<ProgressResult>; // MINI_PROJECT only
getCourseProgress(course, userCourse): {
  completedRequired: number;
  totalRequired: number;
  isCourseComplete: boolean; // every non-optional step done
  projectsBuilt: number; // submitted Mini Projects
  projectsTotal: number; // all Mini Projects, optional or not
};
```

- Both writes refuse a `LOCKED` step with `403` and a step of the wrong type with `400`.
- A Mini Project is done once it has a `submission`. Editing a submission changes only `repoUrl`, `liveUrl` and `updatedAt`.
- Points ([§12](#12-points)) go through the existing `awardPoints` with `itemId = stepId`, so repeats net to one award.
- The SHIKSHA certificate is issued only by the server, for the verified viewer, when `isCourseComplete` is true. Today's certificate `POST` trusts a `userId` in the body and never checks completion; C9 closes that for `SHIKSHA`. Certificate rendering and download are unchanged.

## 7. Step Content

Introduced in C7 and extended in C8. Compiling lives in the API (`apps/api/src/lib/services/shiksha/stepContent.ts`); rendering lives in `@tbe/components` (`StepContent`, also exported at `@tbe/components/step-content` for Admin), so Admin preview and Platform render the same way.

```ts
type CompiledStep =
  | { format: "MARKDOWN"; markdown: string } // rendered by today's Markdown renderers, unchanged
  | { format: "MDX"; tree: StepContentTree }; // a JSON (hast) tree; nothing in it executes

type StepCompileResult =
  | { ok: true; compiled: CompiledStep }
  | { ok: false; error: { message: string; line?: number; column?: number } };

compileStepContent(content: string, format: StepContentFormat): StepCompileResult; // synchronous, cached by content
<StepContent compiled={Extract<CompiledStep, { format: "MDX" }>} theme? />
```

- **No code ever runs.** MDX is parsed with `remark-mdx` (+ GFM), checked against the allowlist, and turned into a hast tree that's rendered with `hast-util-to-jsx-runtime` and a fixed component map. This replaces the planned `next-mdx-remote`: its runtime evaluates compiled code with `new Function()`, which Platform's production CSP (no `'unsafe-eval'`) blocks, and it would only have stripped JavaScript rather than refused it.
- Refused with a line and column: `import`/`export`, `{…}` expressions, fragments, unknown components (including raw HTML tags such as `<script>`), spread props, `on*` props, expression-valued props, unknown props, invalid prop values, and components written inside a sentence (every component is block-level; a one-line component on its own is fine). `javascript:`/`data:` link targets and non-https images are dropped.
- Allowlisted components and their props:

| Component      | Props                                                                                                                                                                                                             | Slice |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `<Video>`      | `provider="youtube"`, `id="…"`, `title="…"`, `start="90"` (seconds). Embedded from `youtube-nocookie.com` (allowed in Platform's `frame-src`)                                                                     | C7    |
| `<Callout>`    | `type="INFO" \| "TIP" \| "WARNING" \| "DANGER"`, `title="…"`, Markdown children                                                                                                                                   | C7    |
| `<CodeTabs>`   | children: fenced code blocks, each with a `title="..."` meta                                                                                                                                                      | C7    |
| `<Checklist>`  | children: one Markdown list (display only; nothing is stored)                                                                                                                                                     | C7    |
| `<Image>`      | `src="https://…"`, `alt="…"` (required), `caption="…"`                                                                                                                                                            | C7    |
| `<Diagram>`    | children: one fenced `mermaid` code block                                                                                                                                                                         | C7    |
| `<Quiz>`       | children: 1–10 `<Question text="…" answer="2" explanation="…">` (`answer` is 1-based, `explanation` optional), each with 2–6 `<Option>…</Option>`. `Question` only inside `Quiz`, `Option` only inside `Question` | C8    |
| `<Playground>` | `template="vanilla" \| "vanilla-ts" \| "react" \| "react-ts" \| "static"`; children: fenced code blocks with a `file=/App.js` meta (optional `active`)                                                            | C8    |

**Every prop is a string literal, and structure is expressed with child elements.** Expression props (`questions={[...]}`) are refused like all other JavaScript, so components parse and validate their string props (for example, `answer` must be a number within the options) and fail the compile on bad input. Admin can't save it.

- `<Video>` hides its provider behind one component, so moving to a signed-URL provider later needs no content change.
- Course reads attach `compiled` to every MDX step the viewer can open (Locked Steps have no content, so nothing is compiled). Step create, update and bulk routes compile MDX and refuse a failure with `400`, `message: "Line N: …"` and `error: { message, line, column }`. `POST /api/v1/admin/shiksha/compile` returns the `StepCompileResult` for Admin's live preview.

## 8. Coupons

Existing Coupon fields are unchanged. C5 adds:

| Field            | Type                 | Rules                                                                                       |
| ---------------- | -------------------- | ------------------------------------------------------------------------------------------- |
| `discountType`   | `CouponDiscountType` | Missing means `PERCENT`.                                                                    |
| `discountAmount` | integer ≥ 1          | Required when `FLAT`, in whole rupees. `discountPercentage` is required only for `PERCENT`. |

### Price after coupon

```ts
finalAmount =
  discountType === "FLAT"
    ? Math.max(0, price - discountAmount)
    : Math.max(0, Math.round(price * (1 - discountPercentage / 100)));
```

Everything else about a coupon (active, expiry, `maxUsage`, `minimumAmount`, and `applicableProducts`, where empty means every product) keeps #1412's behaviour. A `finalAmount` of `0` settles without the gateway (#1412).

### Attaching

A Coupon applies to a Course when its `applicableProducts` is empty or contains the Course `_id`.

- **Attach** adds the id with `$addToSet`. Attaching a Coupon whose `applicableProducts` is empty (it already applies to every product) is refused with `400`, because adding one id would silently narrow it to this course.
- **Detach** removes the id with `$pull`. Detaching a Coupon's **last** product is refused with `409` ("Deactivate or delete this coupon instead"), because an empty list means every product.
- Detaching the Featured Coupon also clears `featuredCouponId`.

### Featured Coupon

Public course reads resolve `featuredCouponId` to:

```ts
featuredCoupon: {
  code: string;
  discountType: CouponDiscountType;
  discountPercentage?: number;
  discountAmount?: number;
  finalAmount: number;
  expiresAt?: string;
} | null;
```

It's resolved with the same eligibility rules checkout uses, including `minimumAmount` against the course price. It's `null` when the coupon is inactive, expired, used up or below its minimum, or no longer applies. Usage counts are never exposed.

### Everything-free warning

Admin asks for a typed confirmation ("FREE") before saving a Coupon with empty `applicableProducts` and either `PERCENT` 100, or `FLAT` with `discountAmount` at least the highest price of any active Course, sheet or Sellable Plan.

## 9. Landing content

Introduced in C11 (hero) and C12 (story sections). All text is plain (no MDX) and trimmed, with the limits shown.

```ts
interface CourseLanding {
  hero?: {
    tagline?: string; // ≤ 140
    heroImageUrl?: string; // https
    highlights?: string[]; // ≤ 4, each ≤ 40
  };
  why?: {
    title?: string;
    stats: {
      label: string;
      value: number;
      unit?: string;
      source: string;
      sourceUrl?: string;
      chart: "BAR" | "LINE" | "COUNTER";
      series?: { x: string; y: number }[]; // BAR and LINE: 2–12 points
    }[]; // 2–6
    imageUrl?: string;
  };
  who?: {
    personas: { icon: string /* lucide name */; title: string; description: string /* ≤ 140 */ }[]; // 1–4
    notFor?: string[]; // ≤ 4
  };
  outcomes?: { items: string[] /* 3–8 */; skills?: string[] /* ≤ 12 */ };
  testimonials?: { name: string; role?: string; photoUrl?: string; quote: string /* ≤ 300 */ }[]; // ≤ 6
  faq?: { q: string; a: string /* ≤ 600 */ }[]; // ≤ 12
  cta?: { title?: string; subtitle?: string };
}

validateCourseLanding(input: unknown): { ok: true; value: CourseLanding } | { ok: false; errors: { field: string; message: string }[] };
```

### View model

```ts
buildLandingView(publicCourse, featuredCoupon): {
  theme: CourseThemeId;
  sections: { id: LandingSectionId; data: unknown }[]; // fixed order, empty sections removed
  jsonLd: object[]; // Course (with offers) always; FAQPage when faq has items
};
```

- **Fallbacks:** `hero` always renders, from the name, `description` and `coverImageURL`. `curriculum` always renders from the steps. `cta` always renders. `build` renders when the Course has Mini Projects (C13). The other sections render only when they have content.
- **Course JSON-LD:** `name`, `description`, `provider` (The Boring Education), `offers: { price, priceCurrency: "INR", availability: "InStock" }` (with `price` `0` for a Free Course), and `hasCourseInstance: { courseMode: "online" }`.

## 10. Course Themes

Introduced in C11 in `@tbe/constants`:

```ts
COURSE_THEMES: Record<
  CourseThemeId,
  {
    label: string;
    colors: {
      bg: string;
      surface: string;
      primary: string;
      accent: string;
      text: string;
      muted: string;
      gradient: [string, string, string];
    };
  }
>;
```

Themes are designed to pass WCAG AA for text on `bg` and `surface`. Admin shows them as swatches. Platform applies them as CSS variables on the landing root only, never on the global `html`.

## 11. API

Every route uses `withApiHandler`, `sendAPIResponse` and `apiStatusCodes`, and takes the viewer from the verified token. Admin writes stay admin-only.

| Method & path                                                                                                    | Who     | Change                                                                                                                                                                                                                    | Slice  |
| ---------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `GET /api/v1/shiksha?slug=` and `GET /api/v1/shiksha/[courseId]`                                                 | anyone  | Return the `PublicCourse` (with `access`) via `loadCourseForViewer`. A `userId` query is ignored.                                                                                                                         | C1     |
| `GET /api/v1/shiksha`                                                                                            | anyone  | List unchanged (no step content). Adds `isPaid`; `isPremium` follows the price. Enrollment marks come from the token, not a `userId` query.                                                                               | C1     |
| `POST /api/v1/user/shiksha/enroll`                                                                               | learner | Sets `enrolledWhileFree`. Paid Courses can be enrolled in without paying.                                                                                                                                                 | C1     |
| `PATCH /api/v1/user/shiksha/course`                                                                              | learner | Refuses a `LOCKED` step with `403` (C1) and a Mini Project with `400` (C9).                                                                                                                                               | C1, C9 |
| `PUT /api/v1/user/shiksha/course/submission`                                                                     | learner | `{ courseId, stepId, repoUrl, liveUrl? }` records a Project Submission.                                                                                                                                                   | C9     |
| `PUT /api/v1/shiksha/[courseId]`                                                                                 | admin   | **Becomes admin-only.** Today only `PATCH` and `DELETE` are guarded, so anyone can `PUT` a course.                                                                                                                        | C1     |
| `POST /api/v1/certificate` (type `SHIKSHA`)                                                                      | learner | The viewer comes from the token, and the certificate is issued only when `getCourseProgress(...).isCourseComplete`.                                                                                                       | C9     |
| `PATCH /api/v1/admin/content-order` (existing)                                                                   | admin   | `{ contentType: "course-chapters", parentId, previousIds, orderedIds }`. Refused unless `orderedIds` is exactly `previousIds` reordered and `previousIds` is still the stored order. C2 reuses it instead of a new route. | C2     |
| `POST /api/v1/admin/shiksha/[courseId]/preview-token`                                                            | admin   | Returns a 15-minute signed token, scoped to the course, for Platform preview.                                                                                                                                             | C11    |
| `POST /api/v1/admin/shiksha/[courseId]/coupons` and `DELETE /api/v1/admin/shiksha/[courseId]/coupons/[couponId]` | admin   | Attach and detach ([§8](#attaching)).                                                                                                                                                                                     | C6     |
| `GET /api/v1/admin/shiksha/[courseId]/learners`                                                                  | admin   | Learners, Full Access reason, progress and submissions; `?format=csv` exports them.                                                                                                                                       | C9     |
| `POST /api/v1/admin/shiksha/compile`                                                                             | admin   | `{ content, format }` returns a `CompileResult`, for live preview.                                                                                                                                                        | C7     |

The course and step create and update routes gain the new fields of [§2](#2-course-fields) and [§3](#3-course-step-fields) in the slice that introduces each field. They validate those fields and, from C7, compile MDX on save.

## 12. Points

| Action                         | Points | Class | Item         | Slice    |
| ------------------------------ | ------ | ----- | ------------ | -------- |
| `COMPLETE_COURSE_CHAPTER`      | 20     | BASE  | step `_id`   | existing |
| `COMPLETE_COURSE_MINI_PROJECT` | 30     | BASE  | step `_id`   | C9       |
| `COMPLETE_COURSE_CERTIFICATE`  | 50     | BONUS | course `_id` | existing |

`COMPLETE_COURSE_MINI_PROJECT` is added to `POINTS_RULES`, `POINT_ACTION_CLASS` and the points action type union.

## 13. Revalidation

Introduced in C11. Platform exposes `POST /api/revalidate-course` with the header `x-revalidate-secret: $COURSE_REVALIDATE_SECRET` and the body `{ slug }`, which revalidates `/shiksha/<slug>`. The API calls it after any admin write to a Course, its steps, its coupons or its Featured Coupon, and on a status change. A failure is logged and never fails the admin write. The page also sets `revalidate: 600` as a backstop.

## 14. Fake Payment Gateway

Introduced in C15. See [ADR 0008](../../adr/0008-fake-payment-gateway.md).

- Selected by `PAYMENT_GATEWAY=fake`. Any other value, or none, means Cashfree.
- **Refused in any production build.** If `PAYMENT_GATEWAY=fake` while `NODE_ENV === "production"`, gateway selection throws, whatever the host or other variables. Every payment route then answers `500` and logs an error, so no order can settle through it. The full-stack harness runs the apps with `next dev` and Vite dev (`NODE_ENV=development`), so it never needs a production build.
- `createCheckout` returns `paymentLink = <API origin>/api/v1/payment/fake/checkout?order_id=…`. That's a plain HTML page with **Pay** and **Fail** buttons. Each button posts a webhook to the real webhook route, signed with `FAKE_GATEWAY_SECRET` using the same HMAC scheme as Cashfree, then redirects to `returnUrl`. The route answers `404` whenever the fake gateway isn't selected.
- `fetchOrderOutcome` returns the outcome the page last recorded for the order, or `PENDING`, so the status page's refresh path is exercised too.
- `readWebhook` verifies the fake signature in constant time.

## 15. Test helpers

- **Integration**: `startMongo()`, `clearCollections()` and `stopMongo()` from the leaderboard helpers. `signAccessToken` makes learner and admin tokens, with admin emails seeded in the admin cache. Only `withApiHandler`'s logging and CORS are mocked, as existing tests do. #1412's fake gateway is passed to `startCheckout` and `settleOrder` directly.
- **Shared fixtures** (whichever slice lands first creates the file; later slices extend it) in `apps/testing/src/fixtures/shiksha.ts`: `makeCourse({ price?, steps? })`, `makeChapter()`, `makeMiniProject()`, `makeCoupon()`, `seedLearner()` and `seedAdmin()`.
- **Full-stack E2E** (C15): `apps/testing/src/e2e-fullstack/`, with its own Playwright config, and excluded from Vitest (`apps/testing/vitest.config.ts` today excludes only `src/e2e/**`). Logins use `seedLearner` and `seedAdmin` and set the auth cookies directly. No `page.waitForTimeout`.
