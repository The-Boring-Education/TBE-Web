# PRD: Shiksha Paid Courses

Specs: [docs/specs/shiksha-paid-courses/](../specs/shiksha-paid-courses/README.md) · Decisions: [ADR 0007](../adr/0007-mini-projects-are-course-steps.md), [ADR 0008](../adr/0008-fake-payment-gateway.md) · Glossary: [CONTEXT.md](../../CONTEXT.md) ("Shiksha Courses") · Builds on #1412

## Problem Statement

TBE wants to launch new Shiksha courses, some free and some sold for a small price (₹10, ₹20, ₹499), and today Shiksha can't do that well:

- **Course pages don't sell.** A course page is a plain overview and a chapter list. It can't explain why the skill matters, who the course is for, or what the learner will build. There's no colour, no motion, no charts and no social proof.
- **Learners only read.** A course is a list of Markdown chapters. There's no place for a learner to build something, so they finish a course with nothing to show for it.
- **Content is limited.** Chapters are Markdown with YouTube links turned into embeds. Authors can't add callouts, code tabs, diagrams, self-check questions or a code playground.
- **Paid courses aren't protected.** A course can be marked premium and given a price, but nothing checks payment. Any learner can enroll for free and read every chapter, and the public course API returns every chapter's full content to anyone, logged in or not.
- **Pricing is confusing for admins.** `isPremium` and `price` can disagree, and the admin form labels price "₹ INR / Paise", while checkout reads it as whole rupees.
- **Coupons are hard to use for a course.** Coupons are percent-only. To attach one to a course, an admin must paste the course id into the coupon, and nothing warns them when a coupon would make every product free.
- **Nothing proves it works end to end.** No test covers an admin creating a course and a learner finding it, paying, learning and finishing. The browser tests mock every API call.

## Solution

Upgrade Shiksha for every course, current and future:

1. **A Course Landing Page for every Course.** One designer-made template with parallax, animated charts and images, coloured by one of a few **Course Themes**. Its sections are a hero, why learn this, who it's for, what you'll build, curriculum, outcomes, testimonials, FAQ and a final call to action. Admins fill them in, empty sections are hidden, and the order is fixed. Pages are statically generated for speed and SEO, and refresh within a minute of an admin saving.
2. **Course Steps.** A Course becomes one ordered list of **Course Steps**. Each step is a **Chapter** (read or watch) or a **Mini Project** (build). Mini Projects are optional unless an admin marks one required. A learner finishes one with a **Project Submission** (a GitHub repo and an optional live link), with no review. At the end the learner sees **Projects Built: X of Y** next to their certificate.
3. **MDX content.** New steps are written in MDX with an allowlist of components: video, callout, code tabs, checklist, image, diagram, a self-check quiz and a web code playground. Existing Markdown chapters keep rendering exactly as today.
4. **Free and Paid Courses.** A Course with a price above 0 is a **Paid Course**; otherwise it's a **Free Course**. Anyone logged in can enroll in a Paid Course and read its **Free Preview** steps. A **Locked Step** shows its title and offers the Purchase, and its content never leaves the server. Buying goes through Platform checkout (#1412). A 100%-off coupon gives a ₹0 Purchase without the payment gateway.
5. **Coupons that work for courses.** Coupons can take off a percentage or a flat rupee amount. Admins attach and detach them from the course editor, and can choose a **Featured Coupon** that the landing page advertises and applies when the learner clicks Buy.
6. **A course editor in Admin**, with tabs for Details & Price, Landing Page, Steps, Coupons, and Learners & Submissions. It has an MDX editor with live preview and lets admins preview a DRAFT course as a learner.
7. **Tests from course creation to certificate.** A journey integration test runs on every PR. A full-stack browser journey (Admin, API and Platform against a real database, with a **Fake Payment Gateway**) runs on PRs that touch these areas and nightly. One real ₹1 sandbox purchase happens on Dev before Production.

## User Stories

### Visitor (Course Landing Page)

1. As a visitor, I want a striking Course Landing Page with motion, images and charts, so that I understand the course's value before signing up.
2. As a visitor, I want "why learn this" stats (for example job openings or salary growth) shown as animated charts with their sources, so that I trust the claims.
3. As a visitor, I want to see who the course is for and who it is not for, so that I can tell quickly whether it fits me.
4. As a visitor, I want to see every Course Step's title, type (Chapter or Mini Project) and length, with Free Preview steps marked, so that I know exactly what I'll learn and build.
5. As a visitor, I want to see the Mini Projects I'll build, so that I can picture what I'll have at the end.
6. As a visitor, I want to see the outcomes and skills I'll gain, so that I know what changes for me.
7. As a visitor, I want to read testimonials from other learners, so that I trust the course.
8. As a visitor, I want an FAQ, so that I get answers without asking.
9. As a visitor, I want to see the price, the crossed-out original price and any Featured Coupon, so that I know exactly what I'll pay.
10. As a visitor, I want a Free Course to say "Free" clearly, so that I don't fear a hidden charge.
11. As a logged-out visitor, I want Enroll or Buy to take me to login and bring me back, so that I don't lose my place.
12. As a visitor on a phone, or with reduced motion turned on, I want a readable page without heavy motion, so that the page works for me.
13. As a visitor coming from Google, I want rich results that show the price and FAQ, so that I can judge the course from the search page.

### Learner

14. As a learner, I want to enroll in a Paid Course without paying, so that I can try its Free Preview steps first.
15. As a learner, I want a Locked Step to show the price, a coupon field and Buy instead of an error, so that I can unlock it right there.
16. As a learner, I want to pay on TBE checkout with a coupon and come back to the step I was on, already unlocked, so that buying doesn't interrupt my learning.
17. As a learner with a 100%-off coupon, I want the course without going through a payment page, so that a free gift feels free.
18. As a learner with Full Access (an Owner, or enrolled while the course was free), I want Buy replaced by Continue learning, so that I never pay twice.
19. As a learner who enrolled while a course was free, I want to keep full access if it later gets a price, so that nothing is taken away from me.
20. As a learner, I want chapters with text, video, callouts, code tabs, images and diagrams, so that I learn the way that suits each topic.
21. As a learner, I want short self-check quizzes inside a chapter, with explanations, so that I know whether I understood it.
22. As a learner, I want to edit and run web code (JS, TS, React, HTML, CSS) in the page, so that I can practise without setting anything up.
23. As a learner, I want a Mini Project to give me a brief, a requirements checklist and a starter repo, so that I know what to build.
24. As a learner, I want to submit my GitHub repo and an optional live link to finish a Mini Project, so that my work is recorded.
25. As a learner, I want to change my Project Submission later, so that I can share my best version.
26. As a learner, I want to see the reference solution after I submit, so that I can compare and learn.
27. As a learner, I want to skip optional Mini Projects and still get my certificate, so that the course fits my time.
28. As a learner, I want points for each Chapter and Mini Project I finish, so that my effort counts on the leaderboard.
29. As a learner, I want a finish screen with my certificate, Projects Built X of Y with links to my work, and a LinkedIn share, so that I can show what I did.
30. As a learner, I want the course to reopen where I left off, so that I can continue quickly.

### Admin

31. As an admin, I want a course editor page with tabs (Details & Price, Landing Page, Steps, Coupons, Learners & Submissions), so that everything about a course is in one place.
32. As an admin, I want to set a price in whole rupees and an optional crossed-out price, and leave the price empty for a Free Course, so that pricing is obvious.
33. As an admin, I want to pick a Course Theme and fill in landing sections, with empty ones hidden, so that every page looks finished.
34. As an admin, I want to enter stats (label, value, unit, source, chart kind) that render as charts, so that I don't need a designer.
35. As an admin, I want to add, edit, delete and drag to reorder Course Steps of type Chapter or Mini Project, so that I control the learning path.
36. As an admin, I want to write MDX with a live preview that matches the learner view, and have saves with broken MDX refused with the line and error shown, so that learners never see a broken step.
37. As an admin, I want to mark a step Free Preview and mark a Mini Project required or optional, so that I control the taster and the certificate rule.
38. As an admin, I want to create percent or flat coupons, attach existing ones to a course or detach them, and create a coupon pre-filled for this course, so that course offers take seconds.
39. As an admin, I want to choose a Featured Coupon for a course, so that the landing page advertises my offer.
40. As an admin, I want a loud warning when a coupon would make every product free, so that I don't give everything away by mistake.
41. As an admin, I want to preview a DRAFT course's landing page and steps as a learner would see them, so that I can check it before publishing.
42. As an admin, I want a published change to show on the landing page within a minute without a release, so that I can fix copy quickly.
43. As an admin, I want to see a course's learners, Owners, progress and Project Submissions, so that I can support learners and spot great work.
44. As an admin, I want existing courses' premium data cleaned up with a dry-run report first, so that no course becomes free or paid by surprise.

### Contributor

45. As a content contributor, I want to send a Course Bundle with steps, Mini Projects and landing content, so that I can write a course without Admin access, but I can never set prices or coupons.

### Team

46. As the team, I want Locked Step content never to leave the server in any API, page prop or Site Search entry, so that paid content can't be scraped.
47. As the team, I want a journey integration test from course creation to certificate on every PR, so that a regression is caught before merge.
48. As the team, I want a full-stack browser journey through Admin, API and Platform on relevant PRs and nightly, with no real money, so that the real UI is proven to work.
49. As the team, I want the Fake Payment Gateway to be impossible to use in production, so that nobody can unlock content without paying.
50. As the team, I want one real ₹1 Cashfree sandbox purchase on Dev before Production, so that the live gateway path is proven.

## Implementation Decisions

### Built on #1412

All payment work uses #1412's payments module: `PRODUCT_CATALOG` (SHIKSHA: one-time, priced from the Course, fulfilled by course enrollment, sold on checkout), `startCheckout`, `settleOrder`, `refreshOrder`, `fulfillPayment` and the `PaymentGateway` interface. Payment and coupon slices are blocked until #1412 merges into `development`. The access, landing, content and Mini Project slices aren't.

### Modules

1. **Course Access** (deep). Given the verified viewer (or none) and a Course, it returns whether the viewer is enrolled, whether they have Full Access, and whether each step is OPEN or LOCKED. It also produces the viewer's redacted Course: Locked Steps keep their id, key, title, type, length and Free Preview flag, but lose their content and Mini Project details. Every course API response, page prop and Site Search entry goes through it. Viewer identity always comes from the verified token.
2. **Course Progress** (deep). It completes or un-completes a Chapter, records or edits a Project Submission, and decides course completion (every required step done) and the certificate. The certificate is issued by the server for the verified viewer only. It counts Projects Built and awards points: the existing chapter action, plus a new Base Learning Action for a Mini Project worth 30 points. Editing a submission never awards again.
3. **Step Content** (deep). `compile(content, format)` returns something the learn page can render, or an error with a line number. MARKDOWN uses today's renderer, unchanged. MDX is parsed on the server into a data tree, with imports, exports and `{…}` expressions refused and only allowlisted components (Video, Callout, CodeTabs, Checklist, Image, Diagram, Quiz, Playground) taking string-literal props. Nothing in it ever executes, so it renders under Platform's CSP without `'unsafe-eval'`. Admin save, admin preview and the learn page use the same compiler and renderer.
4. **Course Pricing & Coupons** (deep, inside #1412's module). It prices a Course (price > 0 means paid), applies a percent or flat Coupon with the result floored at ₹0, and attaches and detaches Coupons to a course. Attaching and detaching can never turn a course Coupon into an all-products one, or narrow an all-products Coupon. It resolves the Featured Coupon with checkout's own eligibility rules, and refuses checkout for a learner who already has Full Access.
5. **Course Landing** (deep). It validates landing content, builds the landing view model (hides empty sections, falls back to name, description, cover and curriculum for old courses), and builds the `Course` (with an `offers` price) and `FAQPage` JSON-LD.
6. **Course Bundle v2.** The bundle carries steps, content format, Free Preview, Mini Project fields, theme and landing content, and no longer carries price, premium or coupons.
7. **Fake Payment Gateway.** A `PaymentGateway` used only by full-stack tests. It's selected by an environment variable and refused in any production build (`NODE_ENV=production`) ([ADR 0008](../adr/0008-fake-payment-gateway.md)).
8. **Admin course editor** (UI).
9. **Platform Course Landing Page, learn page and MDX components** (UI).
10. **Pricing migration script.** A dry-run, then apply, to make existing courses follow the new rule.
11. **Full-stack E2E harness and CI workflow.**

### Data

- **Course** gains `compareAtPrice` (whole rupees, empty or at least the price), `theme` (one of the preset Course Themes), `landing` (structured section content), `featuredCouponId` and `contentVersion` (used to revalidate the landing page). `price` is whole rupees. A Course is paid when `price > 0`. `isPremium` is no longer written by Admin. The API derives it from price for every reader that still uses it (Site Search, cards).
- **Course Step** (today's chapter subdocument, still in the Course's ordered list, so existing ids and progress keep working) gains `type` (CHAPTER by default, or MINI_PROJECT), `contentFormat` (MARKDOWN by default, or MDX), `isFreePreview`, `durationMinutes`, and for Mini Projects `requirements[]`, `starterRepoUrl` and `solutionUrl`. `isOptional` defaults to true for Mini Projects and false for Chapters ([ADR 0007](../adr/0007-mini-projects-are-course-steps.md)).
- **Enrollment** gains `enrolledWhileFree` (set once, at enrollment, from the Course's price at that moment). A missing value counts as `true`, because every course has effectively been free until now. Legacy learners therefore keep access from the first release, and the pricing migration later backfills the value explicitly.
- **Enrollment progress** per step gains `submission` (`repoUrl` from GitHub, optional `liveUrl`, `submittedAt`, `updatedAt`).
- **Coupon** gains `discountType` (PERCENT, the default for existing coupons, or FLAT) and `discountAmount` (whole rupees, for FLAT). Course coupons match on the Course id in `applicableProducts`, as today.

### Access rules

- Free Course: every step is OPEN to an enrolled learner.
- Paid Course: a step is OPEN to an enrolled learner when it's Free Preview, or when the learner has **Full Access**. Otherwise the step is LOCKED. A learner has Full Access when they own the Course through a successful Purchase, or when their enrollment is marked `enrolledWhileFree`. That mark is set when the learner enrolls while the Course is free, and it never changes after that. Adding a price therefore never takes anything away, and no job has to run when a price changes.
- Admins see every step of every Course, unredacted, including DRAFTs. That covers the Admin editor and a short-lived, course-scoped preview token for "Preview as learner". Preview is served from a separate server-rendered, never-cached, `noindex` route, never from the static landing page.
- The landing page and every public API return only the redacted Course. Locked Step content and the Mini Project solution URL are never sent to anyone who can't open them. The solution URL is only sent to a learner who has submitted.

### Checkout

- Buy links go to Platform `/checkout?productType=SHIKSHA&productId=<courseId>&coupon=<featured code>&next=<learn URL for the step>`.
- `startCheckout` refuses a learner who already has Full Access as `ALREADY_OWNED`. A ₹0 order settles at once. A successful order enrolls the buyer if they aren't enrolled yet, exactly once.

### Landing delivery

- Statically generated with `fallback: "blocking"`, and revalidated on demand when an admin saves or publishes a Course. The API calls Platform's revalidate endpoint with a shared secret. A failed revalidation is logged, and a 10-minute time-based revalidation is the backstop.
- Learner state (enrolled, Full Access, progress) loads in the browser through `@tbe/query`.
- Motion uses `framer-motion` and charts use `recharts`, both already in the repo. Both respect `prefers-reduced-motion`.
- Course Themes are a fixed set of 4–6 palettes defined in code and shared by Admin (as a picker) and Platform.

### Admin

- The course editor replaces the course modal. The Steps tab has drag to reorder (one atomic reorder call), a step editor with an MDX editor and a preview that uses the learn page's renderer, and Free Preview and required toggles. Save is refused when MDX doesn't compile.
- The Coupons tab lists Coupons that apply to the Course and has attach, detach, create-for-this-course and "make featured". Coupons with no products and 100% off (or a flat amount at least the highest price on sale) show a blocking confirm.
- The Learners & Submissions tab lists enrolled learners, Owner or Full Access status, progress and Project Submissions, and exports CSV.
- "Preview as learner" opens a DRAFT course on Platform's separate preview route with a 15-minute, course-scoped preview token.

## Testing Decisions

- **Good tests check behaviour through public interfaces** (a route's response, a module's return value, what the learner sees) and never internals. Only the payment gateway is faked. Courses, enrollments, coupons and orders always run against a real in-memory MongoDB.
- **Unit and integration tests per module:**
  - **Course Access:** every viewer state against every step state, redaction of every field, plus integration tests that every course endpoint and page prop is redacted for a learner without Full Access.
  - **Course Progress:** completion with optional and required steps, Projects Built, points once only, and editing a submission.
  - **Step Content:** Markdown parity, MDX components, blocked JavaScript, and errors with line numbers.
  - **Course Pricing & Coupons:** percent, flat, floor at ₹0, applicability, Featured Coupon, and refusal for a learner with Full Access.
  - **Course Landing:** hidden sections, fallbacks and JSON-LD.
  - **Fake Payment Gateway:** pay, fail, a valid signature, and refused in production.
- **UI unit tests:** the admin editor (tabs, reorder, MDX error shown, coupon warning), the landing page (sections hidden, price and Featured Coupon, Free vs Paid call to action), and the learn page (Locked Step card, Mini Project submit, finish screen).
- **Journey integration test (every PR):**
  1. Admin creates a course with Chapters and a Mini Project, prices it, creates and attaches a Coupon, and publishes it.
  2. A learner enrolls, reads the Free Preview, and is refused a Locked Step.
  3. The learner checks out with the Coupon, the order is settled through the webhook, and the Locked Step opens.
  4. The learner submits the Mini Project, completes the course, and gets the certificate and Projects Built.

  Variants: a Free Course, a 100%-off Coupon, a replayed webhook, and a late webhook settled by the status page.

- **Full-stack Playwright journey** (new workflow, on PRs touching Shiksha, payment, coupon or admin-course paths, and nightly on `development`): the same journey through the real Admin and Platform UIs, the API, a MongoDB service and the Fake Payment Gateway's hosted page.
- **Prior art:**
  - `startMongo`/`clearCollections` and `signAccessToken` in the leaderboard integration tests
  - the payment-flow and coupon-lifecycle integration tests
  - #1412's fake gateway in the payment service tests
  - the Shiksha enrollment E2E specs and `/_next/data` fulfilment for page-only E2E
  - `courseBundle` tests
- **Manual:** one real ₹1 Cashfree sandbox purchase on Dev before the Production release.

## Out of Scope

- Admin Grant and Revoke for courses. Comps use a 100%-off Coupon.
- Refunds (handled in Cashfree).
- Bundles of several courses, course subscriptions and EMI.
- Mini Project review, grading or AI review, and a public showcase of submissions.
- Running non-web languages in the playground.
- Signed-URL video hosting. YouTube (unlisted for paid content) is behind a swappable Video component.
- An Instructor section, course reviews and ratings.
- Purchase receipt emails beyond today's enrollment email. Learner Emails (#1429) owns completion emails.
- Recording quiz answers or awarding points for them.

## Further Notes

- **Found while planning, fixed first** (slice C1):
  - `PUT` on the course endpoint has no admin guard (only `PATCH` and `DELETE` do), so anyone can edit any course. Worth a hotfix now.
  - The public course endpoint returns every chapter's full content to anyone.
  - Enrolling ignores price, so any learner can read every chapter of a premium course.
- **Also found** (fixed in C9 for Shiksha): the certificate endpoint trusts a `userId` in the request body and never checks completion.
- The admin price label "₹ INR / Paise" is wrong; prices are whole rupees.
- The landing page fills Site Search's rule that premium content is findable by title but never exposes its body: Course Step Search Entries use the Course's paid status from price.
- Analytics: if #1434 has merged, the course funnel uses `view_item` on the landing page and the existing checkout events. Otherwise this waits for it.
- Unlisted YouTube links can be shared. At these prices that's accepted for v1.
- The first course's topic isn't decided yet. Its content is entered on Dev and Production in the rollout slice.
