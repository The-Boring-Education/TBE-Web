# C12: Landing story sections

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 2, 3, 6, 7, 8, 34

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#9-landing-content)

## What to build

The sections that make the case for a course, filled in by admins and hidden when empty.

- **Why learn this:**
  - 2–6 stats. `COUNTER` animates up to the value. `BAR` and `LINE` render their `series` with `recharts`, themed and animated as they scroll into view.
  - Every stat shows its source, linked when there's a `sourceUrl`.
  - An optional image sits on a parallax layer.
  - Charts have an accessible text summary ("Job openings grew from 12k in 2022 to 48k in 2025").
- **Who is this for:** 1–4 persona cards (lucide icon, title, line), and a "Not for you if…" list.
- **Outcomes:** 3–8 outcomes and up to 12 skill chips.
- **Testimonials:** up to 6 quote cards (photo, name, role). Admin-entered quotes only.
- **FAQ:** an accordion, and the `FAQPage` JSON-LD ([§9](./00-contracts.md#view-model)).
- **CTA copy:** optional title and subtitle for C11's final call to action.
- **Admin Landing Page tab:**
  - Forms for each section, with add, remove and reorder within lists.
  - A chart preview per stat. An icon picker for personas.
  - Field limits from [§9](./00-contracts.md#9-landing-content), shown as counters.
- Sections stay in the fixed order of [§1](./00-contracts.md#1-names). Each is hidden when empty.

### Tests to write

1. Unit, `buildLandingView`: each section appears only with content and keeps the fixed order. `FAQPage` JSON-LD is present only with FAQ items.
2. Unit, `validateCourseLanding`: stat count and series rules, persona count, the testimonial quote limit and the FAQ limit.
3. Unit (Platform): `COUNTER`, `BAR` and `LINE` stats render with their source and accessible summary. Under reduced motion there's no animation.
4. Unit (Platform): personas, "Not for you if", outcomes, testimonials and the FAQ accordion render, and the FAQ is keyboard-operable.
5. Unit (Admin): every section form saves, enforces limits, and previews charts.

## Acceptance criteria

- [ ] Admins can fill in every story section, and learners see them themed and animated, with no motion under reduced motion.
- [ ] Empty sections never render.
- [ ] FAQ content produces `FAQPage` structured data.
- [ ] Tests 1–5 pass.

## Blocked by

- [C11](./11-landing-template.md)
