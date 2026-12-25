---
name: tbe-ui-quality
description: Improves TBE screens, shared components and UI copy without flattening app identities. Use when building UI, polishing layouts, making screens consistent, improving accessibility or responsiveness, or asked to "unslop the UI".
---

# TBE UI quality

For a named UI task, implement the smallest improvement and verify it locally.
For a plan, audit or review, report findings without editing. If the work changes
behavior or a shared contract, also follow [TBE safe change](../tbe-safe-change/SKILL.md).
For a new feature, flow or redesign, start with [TBE UX design](../tbe-ux-design/SKILL.md)
and build from its approved `design.md`.

## Before editing

1. Name the user, screen and primary action. A learner resuming a chapter, a
   visitor comparing resources and an admin scanning totals need different layouts.
2. Check the [app map](../../copilot-instructions.md#22-app-map-and-shared-packages),
   a sibling screen, the app's theme and existing primitives. Trace the route
   into shared components. Check which apps compile the styles before reusing them.
3. Capture the current screen locally with synthetic data at **390x844** and
   **1440x900**. Record the route, theme and state so the comparison is repeatable.
   For a new screen, use the closest existing flow as a reference, not a fake before.

## Make the task easier

- Put the next useful action where users can find it. On DSA Yatra's dashboard,
  check whether the learner can see their goal. On OnCampus, check whether they
  can resume a sheet. Don't copy the same welcome panel into both by default.
- Use the app's type roles, spacing and surface colors. For learning spaces,
  start with [learning typography](../../../packages/components/src/learn/typography.ts).
  Share a component when its behavior and states match, not just its appearance.
- Remove competing accents, repeated labels, nested cards or decorative animation
  when they obscure the task. Keep meaningful status colors, brand cues and focus
  rings. Do not redesign unrelated screens or replace libraries for consistency.
- Prefer specific verbs and stable names across buttons, confirmations and errors.
  Replace motivational filler with a useful next step when one exists. Preserve
  facts, prices, eligibility and product promises. Don't invent progress or claims.
- Preserve navigation, analytics, keyboard order, pending and disabled behavior.
  Show real empty, loading, failure and recovery states where applicable.

## Verify the rendered result

- Run the relevant flow locally and capture matching after screenshots at both
  widths. Inspect them, not just the test exit code. Check long text, overflow,
  tap targets, keyboard focus, supported themes and reduced motion where relevant.
  For a shared change, exercise a second real consumer when one exists.
- Measure computed text and background contrast in affected states: at least
  **4.5:1** for normal text and **3:1** for large text (24px or 18.67px bold).
  For example, white on `#FF4D4D` is only 3.27:1 for a small learning button.
  Check actual styles and other consumers before changing a global color.
- Reuse [Playwright projects](../../../apps/testing/playwright.config.ts) and
  [fixtures](../../../apps/testing/src/e2e/fixtures/) where available. Otherwise
  run the app's own dev script and use a local browser. Admin and Contributor
  both default to port 3008; use different ports if running them together.
- Report the user-visible difference, tested states and local evidence paths.
  Keep evidence outside the repo. If rendering is blocked, say what is
  unverified. Source review is not visual proof. Don't publish or push unless
  asked. When the change goes to a PR, its body shows each changed screen
  before and after at both widths, built and published as in
  [TBE QA](../tbe-qa/SKILL.md) step 7.

No external skill is required. Optional `frontend-design` advice is subordinate
to the app's design. Cursor `unslop` is manual and edits prose only. Do not run
Impeccable tooling pending review of the installer warning.
