---
name: tbe-ux-design
description: Designs TBE-Web product experiences before they are built. It frames the user problem, maps flows and every state, compares options against UX best practices and records the decision in docs/specs/<feature>/design.md. Use when asked to design, redesign, rethink or plan a feature, flow, screen, onboarding, gamification or pricing/checkout UX, or to run a UX review or critique of an existing flow.
---

# TBE UX design

Design produces a decision that someone can build, not just pixels. Write it to
`docs/specs/<feature>/design.md` using [the template](./TEMPLATE.md), next to the
feature's other specs. For a **UX review or critique**, report findings in chat
and edit nothing.

This skill ends at an approved design. Building it follows
[TBE UI quality](../tbe-ui-quality/SKILL.md). If it changes behavior, data, auth or
payments, also follow [TBE safe change](../tbe-safe-change/SKILL.md). Don't start
building until the user approves the design, unless they asked for both.

## Who we design for

- **Learners:** Indian college students and early-career developers. They mostly
  use mid-range Android phones on patchy mobile data, are price-sensitive, and
  read English, often as a second language. Sessions are short: between classes,
  on a commute or after work. Design at **390px on slow 4G first**. Desktop builds
  on that layout.
- **Admins and contributors:** desktop users who scan, compare and edit many
  records. Density, speed, keyboard use and safe bulk actions matter more than
  delight.

Use the glossary in [CONTEXT.md](../../../CONTEXT.md) for product terms (Points,
Level, Learning Action, Period Score, etc.). Don't invent new names for existing ideas.

## Workflow

1. **Frame the problem.** In one sentence, state who the user is, their situation,
   the job they're trying to do and what blocks them today. Name the screen's
   primary action and one success metric. Read the PRD in [docs/prd/](../../../docs/prd/),
   related specs in [docs/specs/](../../../docs/specs/) and ADRs in
   [docs/adr/](../../../docs/adr/). If the user or problem is unclear, ask
   before designing.
2. **Walk what exists.** Run the current flow locally with synthetic data and
   capture it at **390x844** and **1440x900**. Check the closest sibling screens
   in other apps, the [app map](../../copilot-instructions.md#22-app-map-and-shared-packages),
   the app's `tailwind.config.*` and the shared primitives in
   [ui/](../../../packages/components/src/ui/) and [learn/](../../../packages/components/src/learn/).
   Note what already works. You're extending a product, not starting from scratch.
3. **Research patterns.** Find 2–3 products that do the same job well, such as
   LeetCode for problem lists or Duolingo for streaks. For each, note what fits
   TBE's users and what doesn't. Link the sources. Don't copy their visuals,
   copy or assets.
4. **Map the flow.** Cover entry points (nav, email, search, deep link,
   onboarding, checkout return), the steps, the exits and the happy path. Use a
   Mermaid flowchart. Include signed-out, first-time, returning, paid, unpaid and
   expired users wherever they differ.
5. **Cover every state** using the [state matrix](./REFERENCE.md#state-matrix).
   Unspecified states end up as blank screens and stuck spinners.
6. **Compare options.** Draft 2–3 approaches that differ in structure: layout,
   step count or where the decision happens. Colour variants don't count. Use ASCII
   wireframes or a throwaway local prototype when layout is the open question.
   Score each against the frame, the [heuristics](./REFERENCE.md#usability-heuristics)
   and the constraints. Pick one and name what you give up.
7. **Specify.** List the components to reuse or extend, final copy for every
   label, error and empty state, responsive behavior, accessibility notes,
   analytics events and the success metric with a baseline.
8. **Review before handoff.** Run the [design review checklist](./REFERENCE.md#design-review-checklist),
   list open questions for the product owner, and get approval.

## TBE design principles

- **One job per screen.** Give each screen one primary action and one visual
  focal point. Move secondary actions down the visual hierarchy rather than hiding them.
- **Always show the next step.** Learners come back to resume. Dashboards should
  answer "what do I do now?" before anything else.
- **Honest by default.** Before the pay button, show the real price, gateway fees,
  what's included, how long access lasts and the refund policy. Never use fake
  scarcity, confirmshaming, pre-ticked add-ons or hard exits. Gamification
  rewards verified learning and never guilt-trips. See
  [ethics](./REFERENCE.md#ethical-gamification-and-pricing).
- **Speed builds trust.** Show content first, use skeletons that match the
  layout and use optimistic updates for reversible actions. Never lose a
  learner's input or position when the network drops.
- **Consistent behavior, distinct identity.** Keep action names, feedback,
  confirmations and keyboard behavior the same across apps. Each app keeps its
  own colours, density and personality. Reuse the existing design system. Don't
  add a UI library.
- **Accessible by default.** Meet WCAG 2.2 AA from the first draft, not as a
  final fix. See [accessibility](./REFERENCE.md#accessibility-wcag-22-aa).
- **Measure it.** Every design states how we'll know it worked, using
  `@tbe/analytics` events and funnels. See [metrics](./REFERENCE.md#success-metrics-and-analytics).

## Voice

Plain, honest, no hype. Write like a friendly peer, not a corporation or a
cheerleader. Use specific verbs ("Resume chapter 4", not "Continue your
journey"). Keep sentences short and easy to read for people whose second
language is English. Errors say what happened and what to do next. Avoid
"unlock your potential", "Oops!", rocket emoji, fake urgency, ALL CAPS and
motivational filler where a useful next step would fit. Never invent numbers,
testimonials or outcomes. More in [UX writing](./REFERENCE.md#ux-writing).

## Done means

`design.md` contains the frame, the flow, the state matrix, the options with
the chosen one and its trade-offs, the copy, the accessibility notes, the
analytics and the open questions. The user has approved it. Report the path,
the chosen option, what you traded away and the open questions. Keep
screenshots outside the repo unless the user asks to commit them. Don't commit
or push without being asked.

`frontend-design` and Impeccable are optional sources of ideas. They are
subordinate to this skill and the app's existing design. Don't run Impeccable
tooling.
