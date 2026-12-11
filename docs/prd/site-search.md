# PRD: Site Search, Site Settings and the Pricing Surface switch

> **Status:** ready-for-agent · **Spec home:** this file, reviewed in the `feat/site-search` PR (repo-only, no GitHub issues) · **Slices:** [site-search-issues.md](./site-search-issues.md) · **Glossary:** [CONTEXT.md](../../CONTEXT.md) — **Site Search**, **Search Entry**, **Shortcut**, **Pricing Surface**, **Site Setting**

## Problem Statement

Learners can't find things across TBE. Content is spread over seven learner-facing apps (Platform, DSA Yatra, OnCampus, PrepYatra, TechYatra, ResumeYatra, Resources), and each has its own navigation. The only search that exists today is a title filter inside a few catalog screens (the Learn dashboard tabs and the Shiksha and Interview Prep explore pages). A learner who remembers "that two-sum question", "the React interview sheet", "the closures chapter" or "the backend roadmap" has to know which app and which page holds it, then browse. Discovery across apps — from a course to a DSA visualizer to an aptitude topic — effectively doesn't exist, and on the Learn dashboard (where logged-in learners spend most of their time) there is no global navigation at all.

Separately, TBE wants to stop presenting plans and prices as a destination — the **Pricing Surface**: the Pricing nav links, the `/pricing` pages and the "View plans" / "Upgrade" calls-to-action that lead to them — while continuing to sell premium content at the same prices. Today the only way to change what learners see is a code release, so neither the Pricing Surface nor a new search experience can be switched on or off in Prod independently of a deploy.

## Solution

**Site Search** — one search experience reachable from every learner-facing page of every TBE app. A search-bar-style trigger in each app's top chrome ("Search courses, DSA, interview questions… ⌘K"), plus ⌘K / Ctrl+K wherever search is mounted, opens a palette that returns instant, typo-tolerant results from all apps, grouped by kind: courses and their chapters, projects and their chapters, interview sheets and their questions, DSA questions, DSA visualizers, quiz categories, webinars, aptitude topics, core-subject chapters, Resources articles, and **Shortcuts** to apps and key pages. Choosing a result takes the learner straight to it — deep-linked to the exact chapter or question — in the same tab, even when it lives in another TBE app. Premium content is findable by title with a Premium badge; the paywall stays where it is, at the destination. Logged-out visitors can search too, and everyone sees the same results.

**Site Settings** — an Admin page with two per-environment switches, **Site Search** and **Pricing Surface**, that change what every learner sees within about one to two minutes, with no release, and record who flipped what and when. A switch nobody has set keeps today's behaviour, so the release ships dark to Prod.

**Pricing Surface switch** (built after #1412 merges) — when the Pricing Surface is off, the Pricing nav links disappear, `/pricing` pages redirect to the app's home, and every "View plans" / "Upgrade" CTA goes straight to checkout with the product's popular plan preselected. Checkout gains a plan switcher so learners still choose a duration. Selling, prices and paywalls are unchanged.

## User Stories

### Reaching search

1. As a learner on any TBE app, I want a search bar in the header, so that I can find anything on TBE without knowing which app it lives in.
2. As a learner, I want to press ⌘K (Mac) or Ctrl+K (Windows/Linux) on any page where search is available, so that I can search without reaching for the mouse.
3. As a logged-out visitor, I want to search TBE content, so that I can discover what TBE offers before signing up.
4. As a logged-in learner on my Learn dashboard (which has no top navbar), I want the search trigger in the dashboard chrome, so that search is available where I spend most of my time.
5. As a DSA Yatra learner inside the DSA dashboard, I want search in the dashboard chrome, so that I can jump to any question or visualizer.
6. As an OnCampus learner inside the OnCampus dashboard, I want search in the dashboard chrome, so that I can find aptitude topics, core subjects and sheets.
7. As a PrepYatra, TechYatra, ResumeYatra or Resources visitor, I want the same search, so that TBE feels like one product.
8. As a learner reading a course chapter in the learning view, I want a compact search icon, so that I can jump elsewhere without leaving the learning flow.
9. As a learner on a phone, I want a search icon that opens a full-screen search sheet, so that search is comfortable on a small screen.
10. As a learner in the middle of a quiz, at checkout, logging in, or on the payment-status page, I want no search trigger and no search shortcut, so that I can't lose my place by accident.
11. As a learner typing in a text field or the code editor, I want ⌘K / Ctrl+K never to steal my keystrokes, so that search never interrupts writing.

### Finding things

12. As a learner, I want results to appear as I type, so that I can find things in a couple of keystrokes.
13. As a learner who makes a typo ("reat hooks"), I want close matches anyway, so that spelling mistakes don't block me.
14. As a learner, I want results grouped by kind with clear labels, so that I can tell a course from a question at a glance.
15. As a learner, I want exact title matches first, then titles that start with what I typed, then fuzzy matches, so that the thing I named is at the top.
16. As a learner, I want courses, projects and sheets to outrank the chapters and questions inside them when they match equally well, so that the broadest relevant result comes first.
17. As a learner, I want to find a course, project, interview sheet, quiz category, webinar, DSA visualizer or Resources article by its title, keywords or tags, so that I can open it directly.
18. As a learner, I want to find a specific chapter of a course, so that I land on that chapter in the learning view rather than on the course page.
19. As a learner, I want to find a specific chapter of a project, so that I land on that chapter of the project.
20. As a learner, I want to find a specific interview question, so that I land on that question inside its sheet.
21. As a learner, I want to find a DSA question by name (e.g. "two sum"), so that I land on it in DSA Yatra's practice workspace.
22. As an OnCampus learner, I want to find aptitude topics and core-subject chapters, so that I can jump straight to them.
23. As a learner, I want Shortcuts to apps and key pages (my learning dashboard, DSA Yatra, PrepYatra, ResumeYatra, TechYatra, OnCampus, Resources, Leaderboard, Topmate sessions, Shiksha, Projects, Interview Prep, Quizzes, Webinars), so that I can navigate TBE by name.
24. As a learner, I want each result to show where it lives (e.g. a "DSA Yatra" badge when it opens another app), so that I'm not surprised when I'm taken to a different app.
25. As a learner, I want premium results marked "Premium", so that I know before clicking that I may need to buy access.
26. As a learner, I want only published, active content in results, so that I never land on drafts or retired pages.
27. As a learner, I want a clear "no results" state that suggests Shortcuts, so that a failed search still helps me move on.
28. As a learner, I want my recent searches shown when I open search, so that I can repeat a search quickly.
29. As a learner, I want my recent searches kept only on my device and clearable, so that I control them.
30. As a keyboard user, I want to move through results with ↑/↓, open one with Enter and close with Esc, so that search is fully keyboard-driven.
31. As a screen-reader user, I want the palette to be an accessible dialog with an announced, navigable result list, so that I can search without sight.
32. As a learner, I want a result in another TBE app to open in the same tab, so that TBE feels like one product.
33. As a learner on a slow connection, I want results to stay fast, so that the palette feels instant.
34. As a learner, I want search to keep returning results even if one content source is temporarily unavailable, so that one failure doesn't make search useless.
35. As a learner, I want search failures to show a gentle inline message, so that a network error never crashes the page I'm on.

### Privacy and protecting paid content

36. As a learner who paid for premium content, I want premium answers and chapter bodies never exposed through search, so that what I paid for keeps its value.
37. As a webinar registrant, I want my registration never exposed through search, so that my privacy is protected.
38. As a logged-out visitor, I want my searches tracked without identifying me, so that my privacy is respected.

### Content team

39. As a content admin, I want newly published content to appear in search on its own within about 15 minutes, so that publishing stays a single step.
40. As a content admin, I want unpublished or archived content to drop out of search within about 15 minutes, so that learners don't hit dead ends.
41. As a content admin, I want renamed chapters and questions reflected automatically, so that search mirrors the content.
42. As a Resources contributor, I want a new article to become searchable on the next API deployment without touching search code, so that publishing an article stays one step.

### Product insight

43. As the product owner, I want to see what learners search for and which searches return nothing, so that I can prioritise content.
44. As the product owner, I want to see which results learners open (kind, position and app), so that I can tune ranking.
45. As the product owner, I want to see whether search was opened from the trigger or the keyboard shortcut, so that I know how learners discover it.

### Site Settings

46. As an admin, I want a Site Settings page in the Admin app, so that I can control site-wide capabilities without a deploy.
47. As an admin, I want to turn Site Search on or off for everyone, so that I can launch it — or pull it — safely.
48. As an admin, I want to turn the Pricing Surface on or off for everyone, so that we can stop presenting plans as a destination while still selling.
49. As an admin, I want each switch to show who last changed it and when, so that changes are accountable.
50. As an admin, I want a confirmation that names the environment before a switch flips, so that I don't change Prod by accident.
51. As an admin, I want Dev and Prod switches to be independent, so that testing on Dev never affects learners on Prod.
52. As an admin, I want a change to reach learners within about one to two minutes, so that I can react quickly without a release.
53. As TBE, I want only admins to be able to change Site Settings, so that nobody else can hide search or pricing.
54. As a learner, I want TBE to behave exactly as it does today if Site Settings can't be loaded, so that an outage never hides navigation or pricing unexpectedly.
55. As the release manager, I want the release to ship dark to Prod (Site Search off, Pricing Surface on until an admin flips them), so that merging to production changes nothing until we decide.

### Pricing Surface (after #1412)

56. As a learner, when the Pricing Surface is off, I want no Pricing link in navigation, so that the header stays focused on learning.
57. As a learner following an old `/pricing` link while the Pricing Surface is off, I want to be redirected to that app's home or dashboard, so that I never land on a dead page.
58. As a learner on locked content while the Pricing Surface is off, I want "Upgrade" / "View plans" to take me straight to checkout for that product, so that I can still buy.
59. As a learner arriving at checkout from a CTA, I want the product's popular plan preselected, so that the default is the plan most learners choose.
60. As a learner at checkout, I want to switch between the product's active plans (e.g. 3 months, 6 months, lifetime), so that I can still choose a duration without a pricing page.
61. As a learner who already has access, I want upsell CTAs to stay hidden as they are today, so that I'm never asked to buy twice.
62. As a learner finishing checkout from a CTA, I want to return to the page I came from, so that I can continue where I was.
63. As an admin, I want turning the Pricing Surface back on to restore the nav links, `/pricing` pages and CTAs exactly as before, so that the switch is fully reversible.
64. As TBE, I want hidden `/pricing` pages to answer with a temporary redirect, so that search engines don't treat them as permanently gone.

### Developers

65. As a developer, I want one Search Entry contract (kind, title, subtitle, destination app and path, premium flag), so that adding a new kind of content is one mapper.
66. As a developer, I want the search engine behind one module boundary, so that we can move to Atlas Search later without touching any UI.
67. As a developer, I want the search UI to be one shared component that each app mounts with its app id and excluded routes, so that a new app gets search in minutes.
68. As a developer, I want Site Setting keys and their safe defaults defined once and shared by the API, the apps and Admin, so that they never drift.

## Implementation Decisions

### Search Entry contract (shared types)

- **Kinds:** `course`, `course-chapter`, `project`, `project-chapter`, `interview-sheet`, `interview-question`, `dsa-question`, `dsa-visualizer`, `quiz`, `webinar`, `aptitude-topic`, `core-subject-chapter`, `resource`, `shortcut` — a string union, no enums.
- **Search Entry fields returned to clients:** stable `id` (kind-prefixed), `kind`, `title`, `subtitle` (plain-text parent title or short description, truncated), `app` (destination app id), `path` (app-relative path including any query), `isPremium`. Index-only fields (keywords, tags, difficulty, topics) are used for matching but never returned.
- **Destination app ids:** `platform`, `dsayatra`, `oncampus`, `prep-yatra`, `techyatra`, `resume-yatra`, `resources`.
- **Response shape:** `{ query, total, groups: [{ kind, label, entries: SearchEntry[] }] }` wrapped in the standard API envelope; groups ordered by their best hit.

### Deep links (destination of each kind)

| Kind                 | App       | Path                                                                                                          |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------------- |
| course               | platform  | `/shiksha/{courseSlug}`                                                                                       |
| course-chapter       | platform  | `/shiksha/{courseSlug}/learn?chapterId={chapterId}`                                                           |
| project              | platform  | `/projects/{projectSlug}`                                                                                     |
| project-chapter      | platform  | `/projects/{projectSlug}?sectionId={sectionId}&chapterId={chapterId}` _(already supported)_                   |
| interview-sheet      | platform  | `/interview-prep/{sheetSlug}`                                                                                 |
| interview-question   | platform  | `/interview-prep/{sheetSlug}?question={questionTitleSlug}` _(supported on the server; the page fix is below)_ |
| dsa-question         | dsayatra  | `/sheets?topic={topic}&question={questionSlug}`                                                               |
| dsa-visualizer       | dsayatra  | `/visualizers/{visualizerSlug}`                                                                               |
| quiz                 | platform  | `/quizzes/{quizId}`                                                                                           |
| webinar              | platform  | `/webinar/{webinarSlug}`                                                                                      |
| aptitude-topic       | oncampus  | `/aptitude?topic={topic}`                                                                                     |
| core-subject-chapter | oncampus  | `/coresubjects/{subject}/{chapterSlug}`                                                                       |
| resource             | resources | `/resources/{articleSlug}`                                                                                    |
| shortcut             | varies    | fixed list defined once in shared constants                                                                   |

- Project pages already open a chapter from `sectionId` + `chapterId`. Interview-sheet pages already resolve `question` (the slugified question title) on the server, but the page ignored the resolved question and always opened the first one; it now honours it. The question-title slug is one shared helper used by both the API (to build links) and the page (to resolve them). Keeping the URL in sync while a learner moves between chapters is out of scope.

### Visibility and the field allow-list

- Courses: `status` is Published. Projects, quiz categories, aptitude topics and core subjects: `isActive`. Interview sheets, DSA questions and webinars have no gate today, so all are included (matching their public lists). Resources: every article folder except the template. YouFocus playlists are excluded.
- Sources read **only** allow-listed fields via database projections — titles, slugs, ids, short descriptions, tags/keywords, topics, difficulty, premium flags. Answers, chapter/question bodies, quiz questions, prices, and `enrolledUsersList` are never fetched, so they can't leak.
- `isPremium` comes from the containing course/sheet; deep entries inherit it from their parent.
- Premium badges follow each product's own, viewer-independent rule: courses and sheets use `isPremium`, webinars use `!isFree`, and core-subject chapters beyond a subject's free first 30% are premium (one shared helper with the core-subjects API). DSA questions and aptitude topics are not badged: their freemium locks depend on per-topic order and quotas inside the product, so the lock is shown at the destination instead of risking a wrong badge.

### Search modules (API)

- **Search Index (deep module):** built from a list of Search Entries; `search(query, { limit, perGroup })` returns grouped results. Matching is case- and accent-insensitive, prefix-aware and typo-tolerant (edit distance scaled to term length). Field boosts favour title over keywords over subtitle; ranking is exact title, then title prefix, then fuzzy; ties prefer top-level kinds over deep kinds. Defaults: up to 5 entries per group, 40 overall. Queries are trimmed and collapsed; fewer than 2 characters returns no groups. Implemented with MiniSearch (small, dependency-free) — the library never leaks outside this module.
- **Search Sources:** one mapper per kind (record → Search Entries with deep links) plus static sources: Shortcuts and DSA visualizer metadata from shared constants, and a Resources manifest generated from the Resources app's article metadata (title, description, keywords, tags, slug) as part of the API build. Database reads go through query functions that return `{ data, error }` and never throw. A failing source is logged and skipped; the index is built from the rest.
- **Index Cache:** the index is built on first use per server instance and reused for 10 minutes; concurrent requests share a single in-flight build; if a rebuild fails or any source fails, the last good index keeps serving and the rebuild is retried after a minute (a cold start serves the partial index on the same short retry). Build duration and entry counts are logged.
- **Endpoint:** `GET /api/v1/search?q=&limit=` — public (no auth), wrapped like every other route, standard envelope. `q` shorter than 2 characters → 200 with no groups; longer than 100 characters or invalid `limit` → 400; other methods → 405. Cached at Vercel's CDN for 5 minutes (+10 minutes stale-while-revalidate) via `Vercel-CDN-Cache-Control`, while browsers always revalidate (`Cache-Control: public, max-age=0, must-revalidate`), so an edit appears in search within about 15 minutes end-to-end (accepted trade-off).
- Why not Atlas Search: ~1.1k Search Entries on Dev; local dev and CI can't run Atlas Search; zero infrastructure and identical behaviour everywhere. The module boundary keeps Atlas Search a drop-in replacement if volume grows past roughly 50k entries or near-instant freshness becomes a requirement.

### Calling the API from the browser

- Site Search and Site Settings are public, unauthenticated GETs, so browsers call the API directly (a CORS "simple request" with no custom headers, hence no preflight) instead of the same-origin proxy, which would add a second function hop and bypass the CDN cache. The proxy stays the path for authenticated requests.
- Platform's Content-Security-Policy `connect-src` therefore also allows exactly the app's configured API origin (resolved with the same fallbacks as the shared API URL); no other app sends a CSP today.
- Most apps extend Tailwind's spacing scale (`1`–`8` become 8px steps) and breakpoints, so shared Site Search UI uses explicit pixel values for spacing and sizing to look identical in every app.

### App links (shared)

- One resolver turns `(app, path)` into the href to navigate to: a relative path when the destination is the current app (client-side navigation), otherwise an absolute URL on the destination app's origin. Origins come from an optional public per-app env override, else the production domain; Platform keeps using its existing env-aware origin. Results always open in the same tab.

### Site Search UI (shared component library)

- **Provider**, mounted once per app with that app's id and its excluded routes: owns open/close state and the ⌘K / Ctrl+K shortcut (ignored when focus is in an editable element or the code editor; disabled on excluded routes) and renders nothing when the Site Search setting is off. Page regions can switch Site Search off while they are mounted (hiding every trigger and the shortcut). Apps that are always dark but don't set the page-level dark class (Resources) opt the palette into its dark theme; otherwise it follows the page.
- **Trigger** with two variants: `bar` (looks like a search input with placeholder and ⌘K hint) for desktop chrome, `icon` for compact chrome, the learning view and mobile.
- **Palette** built on the existing cmdk command primitives already in the shared library: centered dialog on desktop, full-screen sheet on mobile, Framer Motion open/close, groups in response order, Premium and cross-app badges, empty state with recent searches and suggested Shortcuts, inline loading and error states that never reach an error boundary.
- **Data:** queries are debounced (~150 ms) and fetched through the shared TanStack Query wrapper with an array query key including the normalised query and a 5-minute stale time.
- **Shortcuts** are one shared list used by the API (searchable) and the palette (the six marked `suggested` show before typing and when nothing matches). Certificates are not a Shortcut: there is no page that lists a learner's certificates, only per-certificate links.
- **Recent searches:** the last 8 distinct queries that led to an opened result, stored in `localStorage`, clearable from the palette.
- **Analytics** through the existing `trackEvent` layer and the shared event registry: `site_search_open` (open_method: trigger | shortcut, surface app), GA4's recommended lowercase `search` event with `search_term` and `result_count` (fired once the learner pauses for a second or opens a result, not per keystroke), `site_search_no_results` (search_term), `site_search_result_click` (search_term, result kind, rank, destination app). No user identifiers are added.
- **Mount points:** the shared Navbar for every variant (the learning and study-guide variants use the icon trigger), the Platform Learn dashboard chrome, the DSA Yatra and OnCampus dashboard chrome (the sidebar, plus a Search tab in the bottom tab bar on mobile), and PrepYatra's pages (whose page components render the shared Navbar). **Excluded routes:** checkout, payment status, login, and in-progress quiz play; quiz players that run inside dashboards (the shared quiz player and the pattern quiz) switch Site Search off through the provider while a round is in progress, as do Resources' immersive modes (deep read, quiz, game). **Excluded apps:** Admin, Onboarding, Contributor.

### Site Settings

- **Keys and safe defaults** (defined once in shared constants): `siteSearch` = off, `pricingSurface` = on — i.e. today's behaviour.
- **Storage:** one MongoDB document per key in a new Site Setting collection: `key`, `value` (boolean), `updatedBy` (admin id + email), `updatedAt`. Dev and Prod are independent because they use separate databases.
- **Public read:** `GET /api/v1/site-settings` returns every key merged over the defaults; cached at Vercel's CDN for 60 seconds (+5 minutes stale-while-revalidate) via `Vercel-CDN-Cache-Control`, while browsers always revalidate — a browser-honoured stale-while-revalidate would otherwise mask a flipped switch for up to 5 minutes.
- **Admin:** `GET /api/v1/admin/site-settings` (values + who/when) and `PATCH /api/v1/admin/site-settings` with `{ key, value }`, guarded by the existing admin JWT role check (no machine secret, so every change has a named actor). Unknown keys or non-boolean values → 400.
- **Client hook** `useSiteSettings()` in the shared hooks package: TanStack Query, 60-second stale time, refetched every 60 seconds while the tab is active and on window focus; returns the safe defaults while loading or whenever the latest fetch failed.
- **Admin page "Site Settings"** in the Admin sidebar: a card per switch with what it does, its current state and last change (who/when); flipping opens an AlertDialog naming the environment; feedback via sonner toasts.
- **Rollout:** Prod ships dark. After the PR is merged to `development`, an admin sets Dev to Site Search **on** and Pricing Surface **off** in the Dev Admin. On Prod, an admin flips Site Search on after a smoke test, and the Pricing Surface off once the Pricing slices have shipped.

### Pricing Surface (after #1412 merges)

- A single **upgrade destination** rule used by every "Upgrade" / "View plans" CTA and the dashboard upsells: Pricing Surface on → the app's `/pricing`; off → hosted checkout for that product with its popular plan (`isPopular`, else the lowest sort order among active plans) and a `next` back to the current page, built with #1412's checkout URL helper and product catalog.
- The Navbar Pricing link renders only when the Pricing Surface is on; the existing purchased-learner hiding still applies.
- `/pricing` pages answer with a temporary redirect to the app's home/dashboard when the Pricing Surface is off, decided on the server so the page never flashes.
- Checkout gains a plan switcher for subscription products: the product's active plans in sort order; switching updates the selected plan in the URL and re-quotes, re-validating any coupon. It is part of checkout, not the Pricing Surface, so it's always available.
- Sitemaps and the SEO registry are unchanged; the temporary redirect covers crawlers while the surface is off.

## Testing Decisions

- **Product-owner decision:** v1 ships with **one Playwright E2E smoke** on Platform and no unit or integration suites. Unit tests for the admin-only guard on Site Settings writes and for the no-leak allow-list were offered and explicitly declined; the risk is accepted and reviewers should check both by hand (see the PR checklist).
- **What the smoke covers (external behaviour only):** with Site Search switched on, open the palette from the header trigger and with ⌘K / Ctrl+K, type a query, see grouped results with badges, move with the keyboard, press Enter and land on the result's page; Esc closes the palette.
- **Determinism:** the smoke stubs the Site Settings and search API responses with fixtures, so it doesn't depend on database content or on which environment it runs against.
- **Prior art:** the existing Playwright specs for Platform in the testing app — wait with `waitForSelector` / `waitForResponse`, never fixed timeouts.
- **Good tests here** assert what a learner sees and where they land, not ranking scores, internal state or component structure.

## Out of Scope

- YouFocus playlists.
- Personalised results — enrolled-first ranking, progress ticks, "continue where you left off" (v2).
- A dedicated `/search` results page, and indexing search in search engines.
- Full-text search inside chapter bodies or answers, individual quiz questions, PrepYatra challenges, certificates, learner profiles, or leaderboard entries.
- Atlas Search or any external search service (the module boundary allows it later).
- Search in the Admin, Onboarding and Contributor apps.
- Per-app Site Settings, per-learner targeting, experiments, or scheduled switches.
- Changing prices, plans, coupons, paywall rules, or checkout's payment flow.
- Real-time search updates on admin edits (about 15 minutes of staleness is accepted).
- Unit and integration test suites (product-owner decision above).

## Further Notes

- **Sequencing:** Site Search, Site Settings and the deep links are built first on `feat/site-search`. The Pricing Surface slices start only after #1412 (payments hardening) merges into `development`, because it rewrites checkout and all three `/pricing` pages and introduces the product catalog and checkout URL helper they depend on.
- **Environments:** "Dev" is the Vercel preview deployments of the `development` branch against the Dev database; Prod is the `production` branch against the Prod database. The product owner merges the PR into `development`.
- **Volumes (Dev, Dec 2026):** about 100 top-level entries, 79 course chapters, 33 project chapters, 388 interview questions, 399 DSA questions, 66 core-subject chapters and 56 aptitude topics — roughly 1.1k Search Entries. Revisit the engine past ~50k.
- **Cross-app links on Dev** point to the production domains of other apps unless a per-app origin override is set — the same as the navbar today.
- **Prod release checklist:** merge with switches untouched (no visible change) → smoke test → flip Site Search on → after the Pricing slices ship, flip the Pricing Surface off when ready.
