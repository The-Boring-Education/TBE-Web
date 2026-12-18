---
status: proposed
---

# Content Discovery matches Discovery Answers to the Site Search catalog with rules in code

Recommendations are computed on the server by a pure, rule-based matcher. The input is a learner's **Discovery Answers** (goal, area, level, time per week), stored on their User. The catalog is the published, active content already loaded as **Search Entries** for Site Search. **Discovery Rules** in one code file turn each goal into an ordered list of steps, and keywords fill each step from the catalog. We chose this because:

- the ticket asks for content "in proper order", which is a sequence someone decides, not a similarity score
- TBE has a few hundred pieces of content and no usage data to learn from, so a model would have nothing to train on
- the Search Entry catalog already covers every app with the right visibility rules (published only, premium shown by title only), so discovery can't leak content Site Search wouldn't show

## Considered Options

- **Keep the hand-picked list and only reorder it by answer.** Rejected: the list (`RECOMMENDED_DISCOVERY_ITEMS`) already goes stale and has no projects, quizzes or DSA. Every new course would need a code change.
- **Tag every course, sheet, project and quiz with topic and level in Admin, and match on tags.** Rejected for v1: it means migrations and admin UI across six content models before a learner sees anything. Keywords cover v1. Tags can replace keywords inside the matcher later without changing the API.
- **Embeddings or LLM ranking.** Rejected: it adds cost, latency and a provider to the dashboard's main path, isn't deterministic to test, and doesn't produce an order to learn in.
- **Store answers in `localStorage` (as the current quiz does) or in `UserInterest`.** Rejected: answers must follow the learner across devices and apps. `UserInterest` records interest in products, not learning goals.

## Consequences

- Changing what a learner sees first is a small PR to `rules.ts` and its unit tests, not a data change. Admins can't edit rules until a later slice adds that.
- Recommendations are only as good as content titles, descriptions and keywords. Poorly described content won't be recommended. The S6 review pass exists to catch this.
- Discovery depends on the Site Search index. Content changes reach recommendations within the index's refresh time (about 10 to 15 minutes), and an index build failure falls back to the static list.
- The `contentDiscovery` Site Setting is separate from `siteSearch`, so either can be on without the other.
