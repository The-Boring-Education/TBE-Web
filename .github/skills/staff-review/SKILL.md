---
name: staff-review
description: Reviews TBE-Web like a staff engineer, security first, then refactoring that pays, and proposes the one or few fixes worth making. Use for security reviews, refactoring reviews, release audits and the daily review of what changed on development.
---

# Staff review

Read like the engineer who gets paged when it breaks. Find what can hurt learners,
money or data first, then what makes the code harder to change. Propose only fixes
with an observable benefit, each small enough for one focused PR. For how to make a
fix safely, follow [TBE safe change](../tbe-safe-change/SKILL.md).

## Scope

- **Daily review:** what changed on `origin/development` since the last review, plus
  one area (`apps/*` or `packages/*`) read in full, in turn.
- **Release audit:** the whole `origin/production...origin/development` diff, and the
  apps and packages it touches.
- Read the code as the branch has it (`git show`, `git grep` on the ref), never a
  checkout that may be on another branch. Do not edit files during a review.

## 1. Security, in this order

For each, name the file and line and the request that proves it.

1. **Who can call it.** Every route under `apps/api/src/pages/api` derives the viewer
   from [verified auth](../../../apps/api/src/middleware/userAuth.ts) and admin routes
   keep [withAdminHandler](../../../apps/api/src/middleware/withAdminHandler.ts). Look for
   a route that trusts a user id, role or email from the body, query or a header.
2. **Whose data.** Reads and writes are filtered by the verified user (IDOR). Check list
   endpoints, `[id]` routes, enrollments, progress, certificates and resumes.
3. **Money.** Prices and access come from the server and the
   [catalog](../../../packages/constants/src/productCatalog.ts). The
   [payment webhook](../../../apps/api/src/pages/api/v1/payment/webhook.ts) verifies the
   gateway signature and settles through
   [settleOrder](../../../apps/api/src/lib/services/payment/orders.ts) once, however
   often it is called. Coupons can't stack or go negative.
4. **Input.** Validate at the route. Look for Mongo operator injection (`$where`,
   `$ne` and objects where a string belongs), regexes built from input, unbounded
   `limit`, and HTML rendered from user content.
5. **Where it sends people.** `?redirect=` and similar only go to same-site paths or
   TBE's own hosts. Server-side fetches of user-given URLs (SSRF).
6. **Secrets and logs.** No keys in code or client bundles (`NEXT_PUBLIC_*` is public).
   Logs carry no tokens, passwords or more personal data than needed.
7. **Dependencies.** `pnpm audit --prod` for known issues in what ships. Vercel's
   security tools (MCP `list_security_vulnerabilities`) when you have them.

## 2. Reliability

Unhandled promise paths in routes and jobs, errors swallowed or shown as success,
missing timeouts on outside calls (email, payment, AI), and N+1 queries in hot
routes. When Vercel runtime errors are available (MCP or `vercel errors <project>`),
start from the most frequent one in production.

## 3. Refactoring that pays

Duplicated logic that has already drifted, dead code and unused exports, components
past ~300 lines that mix data and UI, misleading names, and tests that assert
nothing or mock the thing under test. Leave alone code that is merely unfamiliar,
style already covered by lint, and broad renames.

## Report

One line per finding, most severe first, at most 8:

`<severity> <file>:<line> — <what is wrong> — <proof> — <fix> — <how to verify>`

Severity is `critical` (exploitable now: data of others, free access, secrets),
`high` (wrong money or data under a plausible input), `medium` (reliability or a
guard missing behind another), `low` (refactoring). Say plainly when nothing is
worth changing. Never call a guess a finding: unproven goes under "To check".

The fix you propose first is the most severe one that fits a small PR, with a
regression test under `apps/testing` that fails without it.
