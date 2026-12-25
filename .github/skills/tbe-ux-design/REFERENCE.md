# TBE UX design reference

Checklists for [TBE UX design](./SKILL.md). Use the sections that apply to the
design. A settings toggle doesn't need the checkout list.

## State matrix

Specify every row that can happen. If a state is impossible, say why.

| Axis    | States                                                                                                                                                   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User    | Signed out · first visit · returning mid-way · finished · free · paid · access expired · admin                                                           |
| Data    | Empty (first run) · one item · typical · many (pagination or virtualisation) · long names or text · missing optional fields · stale                      |
| Request | Loading (skeleton) · slow (over 3s: say what's happening) · failed (cause and retry) · offline or timeout · partial success                              |
| Action  | Idle · pending (button disabled, label changes) · success (confirm and next step) · failure (keep input, explain) · disabled (say why) · undo or confirm |

First-run empty states explain what the area is, why it's empty and the one
action that fills it. "No sheets yet. Pick one to start practising" beats "No data".

## Usability heuristics

Nielsen's 10, with what each means at TBE:

1. **Visibility of system status:** saving, progress, points and payment status
   are visible and accurate. Progress never goes backwards silently.
2. **Match the real world:** use learner words ("question", "sheet", "chapter")
   and the glossary terms. Avoid internal names such as `contentId` or `stepType`.
3. **User control and freedom:** back works, modals close with Esc, completion
   can be undone and checkout can be left without losing the cart.
4. **Consistency and standards:** the same action has the same name, place and
   feedback in every app.
5. **Error prevention:** validate inline as people type, confirm destructive
   actions and disable double-submit on payments.
6. **Recognition over recall:** show where the learner stopped, recent items and
   filters already applied.
7. **Flexibility and efficiency:** support keyboard shortcuts and bulk actions
   for admins, and deep links into a chapter or question.
8. **Aesthetic and minimalist design:** every element earns its place. Avoid
   nested cards, repeated labels and competing accents.
9. **Help users recover from errors:** use plain cause, a fix and a retry. Never
   show a raw error code alone.
10. **Help and documentation:** put help inline where the question comes up, and
    keep it in the same place on every screen (WCAG 3.2.6).

## Accessibility (WCAG 2.2 AA)

- Contrast: **4.5:1** for body text, **3:1** for large text (24px, or 18.67px
  bold), icons, focus rings and input borders. Check against the app's real
  tokens. Brand reds such as `#FF5757` fail with small white text.
- Never use colour alone to show meaning. Pair status with an icon or text.
- Keyboard: logical tab order, visible focus that sticky headers or toasts
  never hide (2.4.11), no traps, Esc closes overlays, and focus returns to the
  trigger.
- Targets are at least 24×24px (2.5.8). Aim for 44×44px for primary touch actions.
- Anything done by dragging has a single-pointer alternative (2.5.7).
- Forms: visible labels (placeholders aren't labels), errors in text next to
  the field, no re-entering data already given (3.3.7), and no cognitive tests
  for login (3.3.8).
- Reflow at 320px and 200% zoom without horizontal scroll, except code and tables.
- Respect `prefers-reduced-motion`. Motion explains a change and never just decorates.
- Images, charts and visualisers have text alternatives or a data summary.

## Mobile and slow networks

- Design at 390px first. Keep the primary action reachable by thumb and never
  hidden behind hover-only controls.
- Use the right keyboard via `inputmode` or `type` (numeric, email, tel, url)
  and fill in what we already know.
- Core Web Vitals targets: **LCP under 2.5s, INP under 200ms, CLS under 0.1**.
  Reserve space for images and async content. Lazy-load content below the fold.
- Assume slow 4G, flaky Wi-Fi and older devices. Keep first-screen
  payloads small, avoid heavy animation libraries on landing pages, and make
  video optional.
- Keep form input and reading position across reloads, network drops and the
  login redirect. Mutations that can be retried should be safe to retry.

## Learning experience

- **Cognitive load:** one concept per step. Chunk long content and progressively
  disclose advanced options.
- **Resume first:** a returning learner reaches where they left off in one tap.
- **Honest progress:** progress comes from verified completion, not page views.
  Show what's left, not only what's done.
- **Fast, specific feedback:** say what was right or wrong and why, then the next step.
- **Motivation without guilt:** streaks and goals forgive missed days, celebrate
  in proportion (finishing a course is bigger than one question), and never
  shame. Points follow the Learning Action and Pace Limit rules in
  [CONTEXT.md](../../../CONTEXT.md).
- **Learner choice:** let learners choose their path and pace. Recommend a
  default, but don't lock them in.
- **Finite sessions:** prefer clear stopping points over endless feeds.

## Ethical gamification and pricing

Never ship these dark patterns:

- Fake urgency or scarcity: countdowns that reset, invented "only 3 seats left"
- Confirmshaming: "No thanks, I don't want a job"
- Pre-ticked add-ons, sneaking items into the basket, or hidden fees revealed at the last step
- Hard exits: cancelling or opting out is harder than joining
- Nagging: repeated pop-ups after a "no"
- Disguised ads or sponsored content not marked as such
- Unlabelled auto-renewal or forced continuity
- Invented social proof: made-up counts, ratings or testimonials. Use real
  Hall of Fame stories only

Gamification must reward learning, not grinding or spending. Leaderboards need
an opt-out and must not shame low ranks.

## Conversion and checkout

- Before the pay button, show the price in INR (`Intl.NumberFormat('en-IN')`,
  e.g. ₹1,499), any gateway fee, what's included, access duration, one-time
  vs recurring, and refund terms. Payment rules live in the
  [product catalog](../../../packages/constants/src/productCatalog.ts). Don't
  restate prices in copy by hand.
- Let learners see free content or a preview before asking them to pay or sign in.
- Ask for the fewest fields possible. Signed-in details are prefilled.
- Make failure recoverable: a failed or abandoned payment shows clearly what
  happened and offers retry. A pending payment says when to check back.
- After payment, send the learner straight to the content they bought on
  `/learn`, not a generic thank-you page.
- Trust comes from real signals: refund policy, support contact and real
  outcomes. Never use invented numbers.

## UX writing

- Buttons use verb + object: "Start sheet", "Save changes", "Pay ₹1,499".
  Avoid "Submit", "OK" and "Click here".
- Confirmations name the consequence: "Delete 3 questions?" → "Delete" /
  "Keep". Never use "Are you sure?" with OK/Cancel.
- Errors explain what happened, why if known and what to do: "Payment didn't go
  through. You weren't charged. Try again or use another UPI app."
- Empty states explain what the area is, why it's empty and the one action to take.
- Use sentence case. Use numerals ("3 questions"). Use Indian date format
  ("12 Jan 2027"). Use short paragraphs.
- Use the same word for the same thing everywhere, following
  [CONTEXT.md](../../../CONTEXT.md).
- Don't use jargon a first-year student wouldn't know without a hint. Don't
  make promises such as placements or salaries that the product doesn't make.

## Success metrics and analytics

- Name one **primary metric** (for example, chapter resume rate or checkout
  completion) and one **guardrail** (for example, refund rate or opt-outs). Add
  the baseline if known.
- Map each to existing `ANALYTICS_EVENTS` or `ANALYTICS_FUNNELS` in
  [`@tbe/analytics`](../../../packages/analytics/src/). Propose new events only
  for gaps and follow [docs/analytics](../../../docs/analytics/README.md).
- Say where to read it, such as admin growth analytics or GA4 funnels, and
  when to review it.

## Pattern research

For each reference product, record: link · the job it solves · what to take ·
what doesn't fit TBE's users (price, device, network, language) · risk. Take
patterns, not pixels. Prefer products our learners already use, such as
LeetCode, GeeksforGeeks, Duolingo, YouTube, UPI apps and Razorpay checkout.

## Design system

- Tokens come from the target app's `tailwind.config.*`. Each app has its own
  palette and density. Don't make one app look like another.
- Reuse the shared primitives in [ui/](../../../packages/components/src/ui/) and
  learning components and [typography](../../../packages/components/src/learn/typography.ts)
  in [learn/](../../../packages/components/src/learn/) before proposing new ones.
- Share a component only when its behavior and states match across apps. Use
  string-union variants (`"PRIMARY" | "SECONDARY" | …`), `<LoadingSpinner />`
  and Framer Motion, following the
  [component rules](../../copilot-instructions.md#23-ui-component-rules).
- Admin follows its local `src/components/ui/`: dense tables with sort, filter
  and search, bulk actions, an `AlertDialog` for destructive actions, a visible
  save state and no layout shift while loading.

## Design review checklist

- [ ] The frame names the user, job, blocker, primary action and success metric
- [ ] The current flow and sibling screens were checked, with references cited
- [ ] The flow covers every entry point, exit and user type that differs
- [ ] Every row of the state matrix is specified or ruled out
- [ ] There are 2–3 structurally different options, with the choice and trade-offs written down
- [ ] It works at 390px on slow 4G and keeps input across failures
- [ ] WCAG 2.2 AA is covered: contrast, focus, targets, labels, motion and reflow
- [ ] There are no dark patterns, and pricing and fees are clear before payment
- [ ] Final copy is written for every label, error, empty state and confirmation, in TBE voice
- [ ] Existing components and tokens are reused, and new ones are justified
- [ ] Analytics events, the metric, the guardrail and the baseline are defined
- [ ] Open questions are listed for the product owner
