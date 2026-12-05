# Site Search — implementation slices

Parent: [PRD — Site Search, Site Settings and the Pricing Surface switch](./site-search.md). These are tracer-bullet vertical slices: each one cuts through every layer it needs and is demoable on its own. Vocabulary follows [CONTEXT.md](../../CONTEXT.md).

**Testing:** per the PRD's product-owner decision, the only automated test is the Playwright E2E smoke delivered in slice 2. Every other acceptance criterion is verified by hand during review or in the Dev walkthrough (slice 12).

| #   | Slice                                                                | Type | Blocked by | Status                             |
| --- | -------------------------------------------------------------------- | ---- | ---------- | ---------------------------------- |
| 1   | Site Settings: Admin page, switches and public read                  | AFK  | —          | done                               |
| 2   | Site Search tracer bullet: courses on the Platform navbar            | AFK  | 1          | done                               |
| 3   | Course chapters, projects and project chapters                       | AFK  | 2          | done                               |
| 4   | Interview sheets and interview questions                             | AFK  | 2          | done                               |
| 5   | DSA questions and DSA visualizers                                    | AFK  | 2          | done (in-app link check: slice 10) |
| 6   | Quiz categories, webinars, aptitude topics and core-subject chapters | AFK  | 2          | done                               |
| 7   | Resources articles                                                   | AFK  | 2          | done                               |
| 8   | Shortcuts, recent searches and the no-results state                  | AFK  | 2          | done                               |
| 9   | Search across the rest of Platform                                   | AFK  | 2          | done                               |
| 10  | Search in DSA Yatra and OnCampus                                     | AFK  | 2          | todo                               |
| 11  | Search in PrepYatra, TechYatra, ResumeYatra and Resources            | AFK  | 2          | todo                               |
| 12  | Dev acceptance                                                       | HITL | 1–11       | todo                               |
| 13  | Pricing Surface: nav links and `/pricing` redirect                   | AFK  | 1, #1412   | blocked (#1412)                    |
| 14  | Upgrade CTAs go straight to checkout                                 | AFK  | 1, #1412   | blocked (#1412)                    |
| 15  | Checkout plan switcher                                               | AFK  | #1412      | blocked (#1412)                    |
| 16  | Pricing Surface acceptance on Dev                                    | HITL | 13–15      | blocked                            |

---

## 1. Site Settings: Admin page, switches and public read

**Type:** AFK · **User stories:** 46–55, 68

### What to build

Admins get a "Site Settings" page in the Admin app with two switches, **Site Search** and **Pricing Surface**, each showing its current state and who changed it last and when. Flipping a switch asks for confirmation naming the environment, then saves. Every TBE app can read the current switches from a public, CDN-cached endpoint through a shared hook that falls back to the safe defaults (Site Search off, Pricing Surface on) while loading or on error. Nothing learner-visible changes in this slice.

### Acceptance criteria

- [x] The Admin sidebar has "Site Settings"; the page lists Site Search and Pricing Surface with a one-line description, current state, and last change (admin email + time) or "Default — never changed".
- [x] Flipping a switch opens a confirmation that names the environment; confirming saves and shows a success toast; cancelling changes nothing.
- [x] The admin write endpoint answers 401 without a token and 403 for a non-admin; unknown keys or non-boolean values get 400; a successful write records who and when.
- [x] The public read endpoint returns both keys merged over the defaults, CDN-cached for 60 s (+300 s stale-while-revalidate) via `Vercel-CDN-Cache-Control` while browsers always revalidate.
- [x] On an empty database the public read returns Site Search off and Pricing Surface on.
- [x] The shared `useSiteSettings()` hook returns the defaults while loading or on error, and the stored values once loaded.
- [x] Setting keys and defaults are defined once in shared constants and used by the API, the apps and Admin.

### Blocked by

None — can start immediately.

## 2. Site Search tracer bullet: courses on the Platform navbar

**Type:** AFK · **User stories:** 1–3, 12–15, 25–26, 30–36, 43–45, 65–67

### What to build

The thinnest end-to-end Site Search. On Platform pages that show the shared Navbar, a search-bar trigger ("Search courses, DSA, interview questions… ⌘K") and ⌘K / Ctrl+K open the palette — but only when the Site Search setting is on. Typing searches published courses through the public search endpoint, backed by the in-memory Search Index and its 10-minute per-instance Index Cache, with CDN-cached responses. Results appear grouped with Premium badges; Enter or click navigates to the course. This slice establishes the Search Entry contract, the Search Index, the Index Cache, the courses source, the App Links resolver, the provider / trigger / palette in the shared component library, the analytics events, and the Playwright E2E smoke.

### Acceptance criteria

- [x] With Site Search off (the default), no trigger renders and ⌘K / Ctrl+K does nothing.
- [x] With Site Search on, the trigger shows on Platform navbar pages; clicking it or pressing ⌘K / Ctrl+K opens the palette; Esc closes it.
- [x] Typing two or more characters shows matching published courses under "Courses"; drafts and archived courses never appear; a typo still matches (e.g. "javscript" finds a JavaScript course).
- [x] Exact title matches rank above title-prefix matches, which rank above fuzzy matches.
- [x] ↑ / ↓ move the selection and Enter opens the course page in the same tab.
- [x] Premium courses show a Premium badge.
- [x] Search endpoint: `q` shorter than 2 characters → 200 with no groups; longer than 100 characters → 400; non-GET → 405; CDN-cached for 300 s (+600 s stale-while-revalidate) via `Vercel-CDN-Cache-Control` while browsers always revalidate; only allow-listed fields are fetched and returned.
- [x] A failing search request shows an inline message in the palette and never reaches an error boundary.
- [x] Analytics fire through the existing layer: `SITE_SEARCH_OPENED` (source, surface app), GA4 `search` (search_term, result_count) when the learner pauses or opens a result, `SITE_SEARCH_NO_RESULTS`, `SITE_SEARCH_RESULT_CLICKED` (search_term, kind, rank, destination app).
- [x] The Playwright E2E smoke (trigger + ⌘K open, query, grouped results, keyboard navigation, Enter lands on the page, Esc closes) passes with stubbed Site Settings and search responses.

### Blocked by

- Slice 1

## 3. Course chapters, projects and project chapters

**Type:** AFK · **User stories:** 16, 18, 19, 41

### What to build

Search finds every chapter of a published course, every active project, and every chapter of an active project. Course chapters deep-link into the learning view. Project pages already open a specific chapter from its section and chapter ids, so project-chapter results land exactly where they should.

### Acceptance criteria

- [x] A course chapter's title returns it under "Course chapters" with its course as subtitle; Enter lands on that chapter in the course learning view.
- [x] Active projects appear under "Projects"; inactive projects never appear.
- [x] Project chapters appear under "Project chapters" with the project as subtitle; Enter opens that chapter on the project page.
- [x] A project page opened with a chapter's section and chapter ids opens that chapter; without them it opens the learner's first incomplete chapter (existing behaviour).
- [x] When a course and one of its chapters match equally well, the course ranks first.
- [x] Chapter entries inherit the Premium flag of their course.
- [x] Chapter bodies are never fetched or returned.

### Blocked by

- Slice 2

## 4. Interview sheets and interview questions

**Type:** AFK · **User stories:** 17, 20, 36

### What to build

Search finds every interview sheet and every question inside it. The interview-sheet page already resolves a `question` slug on the server but then ignored it; it now opens that question, so question results land on the exact question.

### Acceptance criteria

- [x] Sheets appear under "Interview sheets"; questions appear under "Interview questions" with their sheet as subtitle.
- [x] Enter on a question opens that sheet with the question selected; a missing or unknown question slug falls back to the first question.
- [x] Question entries inherit the Premium flag of their sheet.
- [x] Answers are never fetched or returned.

### Blocked by

- Slice 2

## 5. DSA questions and DSA visualizers

**Type:** AFK · **User stories:** 21, 24, 32

### What to build

Search finds every DSA question and every DSA visualizer — the first results that live in another app. From any app other than DSA Yatra they carry a "DSA Yatra" badge and open the DSA Yatra origin in the same tab; inside DSA Yatra they navigate client-side.

### Acceptance criteria

- [x] DSA questions appear under "DSA questions" with topic and difficulty as subtitle; Enter opens DSA Yatra's practice workspace with that topic and question selected.
- [x] Visualizers appear under "Visualizers"; Enter opens the visualizer page.
- [x] From Platform, these results show a "DSA Yatra" badge and use an absolute URL on the DSA Yatra origin (honouring a per-app origin override when set); from DSA Yatra they use a relative path.
- [x] Answers are never fetched or returned.

### Blocked by

- Slice 2

## 6. Quiz categories, webinars, aptitude topics and core-subject chapters

**Type:** AFK · **User stories:** 17, 22, 37

### What to build

Search finds active quiz categories and every webinar on Platform, plus active aptitude topics and active core-subject chapters on OnCampus (with an "OnCampus" badge from other apps).

### Acceptance criteria

- [x] Active quiz categories appear under "Quizzes" and open their quiz category page; inactive ones never appear.
- [x] Webinars appear under "Webinars" and open their webinar page; registrant lists are never fetched or returned.
- [x] Active aptitude topics appear under "Aptitude" and open OnCampus aptitude practice on that topic.
- [x] Active core-subject chapters appear under "Core subjects" with the subject as subtitle and open that chapter on OnCampus.
- [x] OnCampus results show an "OnCampus" badge from other apps.

### Blocked by

- Slice 2

## 7. Resources articles

**Type:** AFK · **User stories:** 17, 42

### What to build

Search finds every Resources article and roadmap. Their metadata (slug, title, description, keywords, tags) is collected into a manifest generated from the Resources app's article folders as part of the API build, so a new article becomes searchable on the next API deployment with no other change.

### Acceptance criteria

- [x] The manifest is generated from every article folder except the template, as part of the API build, and is reproducible by a single script.
- [x] Articles appear under "Resources" with their description as subtitle, show a "Resources" badge from other apps, and open the article page.
- [x] Keywords and tags are searchable (e.g. "rag" finds the Agentic AI roadmap).
- [x] Adding an article folder and redeploying the API makes it searchable with no other change.

### Blocked by

- Slice 2

## 8. Shortcuts, recent searches and the no-results state

**Type:** AFK · **User stories:** 23, 27–29

### What to build

Learners can navigate TBE by name through **Shortcuts** (apps and key pages), see their recent searches when they open the palette, and get a helpful state when nothing matches.

### Acceptance criteria

- [x] Shortcuts are defined once (my learning dashboard, DSA Yatra, PrepYatra, ResumeYatra, TechYatra, OnCampus, Resources, Leaderboard, Topmate sessions, Shiksha, Projects, Interview Prep, Quizzes, Webinars; no Certificates page exists to link to) and are searchable by name and keywords (e.g. "resume" finds ResumeYatra).
- [x] Opening the palette with an empty query shows recent searches (the last 8 distinct queries that led to an opened result, newest first) and suggested Shortcuts.
- [x] "Clear" removes recent searches; they are stored only in the browser.
- [x] A query with no results shows a friendly message and suggested Shortcuts, and fires `SITE_SEARCH_NO_RESULTS`.

### Blocked by

- Slice 2

## 9. Search across the rest of Platform

**Type:** AFK · **User stories:** 4, 8–11

### What to build

Site Search reaches every Platform page a learner uses: the Learn dashboard chrome (which has no top navbar), an icon trigger in the course learning view, a full-screen sheet on mobile, and no search where it would get in the way.

### Acceptance criteria

- [x] The Learn dashboard shows the trigger (bar on desktop, icon on mobile).
- [x] The course learning view shows an icon trigger.
- [x] On mobile widths, the icon opens a full-screen search sheet.
- [x] Checkout, payment status, login and in-progress quiz play show no trigger, and ⌘K / Ctrl+K does nothing there.
- [x] ⌘K / Ctrl+K is ignored while focus is in an input, textarea, contenteditable element or the code editor.

### Blocked by

- Slice 2

## 10. Search in DSA Yatra and OnCampus

**Type:** AFK · **User stories:** 5–7

### What to build

DSA Yatra and OnCampus mount Site Search: the shared navbar shows the trigger, and so do their own dashboard headers, in their dark theme.

### Acceptance criteria

- [ ] DSA Yatra: the trigger shows in the shared navbar and in the DSA dashboard header; ⌘K / Ctrl+K works on dashboard pages; same-app results navigate client-side and other-app results open their origin.
- [ ] OnCampus: the trigger shows in the OnCampus dashboard header; ⌘K / Ctrl+K works on dashboard pages; same-app results navigate client-side.
- [ ] Both respect the apps' dark theme on desktop and mobile.
- [ ] With Site Search off, neither app shows a trigger.

### Blocked by

- Slice 2

## 11. Search in PrepYatra, TechYatra, ResumeYatra and Resources

**Type:** AFK · **User stories:** 7

### What to build

The remaining learner-facing apps mount Site Search so the experience is the same everywhere: TechYatra, ResumeYatra and Resources through the shared navbar, and PrepYatra in its page headers (it has no app-wide chrome).

### Acceptance criteria

- [ ] TechYatra, ResumeYatra and Resources show the trigger in their navbars; ⌘K / Ctrl+K works on those pages.
- [ ] PrepYatra pages show the trigger in their header and support ⌘K / Ctrl+K.
- [ ] Light and dark themes look right in each app; Resources' immersive modes (zen, quiz, game) don't show the trigger.
- [ ] With Site Search off, none of these apps shows a trigger.

### Blocked by

- Slice 2

## 12. Dev acceptance

**Type:** HITL · **User stories:** 39–40, 51–52, 55

### What to build

The product owner merges the PR into `development`, sets the Dev switches, and walks through Site Search on the Dev previews.

### Acceptance criteria

- [ ] PR merged into `development` and the Dev previews are built.
- [ ] In the Dev Admin: Site Search **on**, Pricing Surface **off** (the Pricing switch has no learner effect until slices 13–15 ship).
- [ ] Walkthrough: every kind of Search Entry is findable and lands on the right page; cross-app badges and links are right; logged-out search works; excluded routes show no trigger; the mobile sheet works; analytics events appear in GA DebugView.
- [ ] Manual safety checks (no automated tests by decision): a non-admin token gets 403 on the admin Site Settings write; searching a phrase that only appears inside an answer or a chapter body returns nothing.
- [ ] Ranking spot-check with ten real queries; boosts tuned if needed.

### Blocked by

- Slices 1–11

## 13. Pricing Surface: nav links and `/pricing` redirect

**Type:** AFK · **User stories:** 56–57, 63–64

### What to build

The Pricing Surface switch starts to matter: when it's off, no navbar shows a Pricing link and the `/pricing` pages of DSA Yatra, OnCampus and PrepYatra send learners to the app's home or dashboard with a temporary redirect decided on the server. Built on top of #1412's rewritten pricing pages.

### Acceptance criteria

- [ ] Pricing Surface on: unchanged behaviour — nav links per app, purchased-learner hiding, `/pricing` pages render.
- [ ] Pricing Surface off: no Pricing link in any navbar (desktop and mobile); `/pricing` answers with a temporary (307) redirect to the app's home or dashboard without rendering the page first.
- [ ] Flipping the switch back on restores everything within about one to two minutes.

### Blocked by

- Slice 1
- #1412 (payments hardening) merged into `development`

## 14. Upgrade CTAs go straight to checkout

**Type:** AFK · **User stories:** 58–59, 61–63

### What to build

One shared upgrade-destination rule drives every "View plans" / "Upgrade" CTA and dashboard upsell in DSA Yatra and OnCampus: with the Pricing Surface on it goes to `/pricing` as today; with it off it goes straight to hosted checkout for that product with its popular plan preselected and a return link to the current page.

### Acceptance criteria

- [ ] Every upsell CTA in DSA Yatra and OnCampus uses the shared rule (no CTA links to `/pricing` directly).
- [ ] Pricing Surface on → `/pricing` (today's behaviour).
- [ ] Pricing Surface off → checkout for that product with the popular plan (`isPopular`, else the lowest sort order among active plans) and `next` pointing back to the current page.
- [ ] Learners who already have access still see no upsells.

### Blocked by

- Slice 1
- #1412 merged into `development`

## 15. Checkout plan switcher

**Type:** AFK · **User stories:** 60

### What to build

Checkout lets learners switch between a subscription product's active plans, so choosing a duration no longer needs a pricing page. Always on — it's part of checkout, not the Pricing Surface.

### Acceptance criteria

- [ ] For subscription products, checkout lists the product's active plans in sort order with the selected plan highlighted.
- [ ] Switching plans updates the selected plan in the URL and re-quotes the price; an applied coupon is re-validated for the new plan.
- [ ] One-time products are unchanged.

### Blocked by

- #1412 merged into `development`

## 16. Pricing Surface acceptance on Dev

**Type:** HITL · **User stories:** 56–64

### What to build

The product owner verifies the Pricing Surface switch end-to-end on Dev before it is flipped in Prod.

### Acceptance criteria

- [ ] With the Pricing Surface off on Dev: nav links are gone, every `/pricing` redirects, and every DSA Yatra and OnCampus upsell lands on checkout with the popular plan and a working plan switcher.
- [ ] With it back on: everything is restored.
- [ ] Sign-off recorded to flip the Pricing Surface off in Prod after release.

### Blocked by

- Slices 13–15
