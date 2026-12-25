---
name: tbe-safe-change
description: Preserves TBE behavior through focused fixes, refactoring and regression checks. Use when fixing bugs, changing shared behavior, handling API failures, or working on authentication, authorization, validation, payments or data writes.
---

# TBE safe change

Implement and verify the requested change locally. For reviews, plans and dry
runs, describe the evidence and proposed checks without changing files or data.
Start with the [target app and its conventions](../../copilot-instructions.md#22-app-map-and-shared-packages).

## Establish what must stay true

1. Trace the affected action through its callers, hook, service, route and data
   boundary as far as relevant. For shared code, identify consumers and differences
   in props, defaults, auth, analytics and error handling.
2. For a bug, reproduce the failing case and add a focused regression test where
   feasible. For a refactor, use existing tests or characterize observable behavior
   before moving code. Separate intended changes from behavior to preserve.
3. Fix the root cause in the smallest responsible layer. Reuse existing helpers.
   Preserve public types, response shapes and side effects. Avoid unrelated
   migrations, dependency changes and broad cleanup.

## Check the boundaries touched by the change

- **Requests:** Check the response envelope as well as transport errors. Keep
  database `{ data?, error? }` results distinct from client query failures.
  Propagate failures to the UI, preserve valid zero/empty results and offer a
  recovery action. For [Admin stats](../../../apps/admin/src/api/dashboardApi.ts),
  distinguish a failed first fetch, a successful zero count and a successful retry.
- **Writes:** Test pending, success and failure. Guard repeated submissions,
  preserve retries and refresh the right query keys. A failed write must not
  show success. Keep existing logging and monitoring without exposing private data.
- **Access:** Validate input at the route. Derive the viewer from [verified
  auth](../../../apps/api/src/middleware/userAuth.ts), enforce ownership on the
  server and retain `withAdminHandler` for admin routes. Exercise the allowed and
  denied cases with local fixtures. A hidden button is not authorization.
- **Payments:** Keep server pricing and [catalog rules](../../../packages/constants/src/productCatalog.ts).
  Preserve currency units. Route outcomes through [settleOrder](../../../apps/api/src/lib/services/payment/orders.ts);
  repeated notifications must not grant access twice. Use the fake gateway in
  [payment tests](../../../apps/testing/src/integration/payments/), not live transactions.

## Verify and report

Select the smallest relevant tests under `apps/testing/src`. Run affected lint,
type or consumer build checks when applicable. For rendered changes, use
[TBE UI quality](../tbe-ui-quality/SKILL.md) for the same flow, not a second review.

For example, when refactoring chapter completion, verify the toggle, pending
state, disabled controls and navigation using the component and its consumer:

```sh
pnpm --filter @tbe/testing test:unit src/unit/components/common/LearnButton.test.tsx src/unit/components/learn/CourseLearningSpace.test.tsx
```

Report the original case, fix, exact checks and results, and anything still
untested. Distinguish a blocked check from a pass. Do not commit, push, publish
evidence, deploy or run remote migrations as part of local verification.
