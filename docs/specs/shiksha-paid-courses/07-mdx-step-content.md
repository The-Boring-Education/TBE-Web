# C7: MDX Step Content

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 20, 36

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#7-step-content)

## What to build

Authors write steps in MDX with rich components and see exactly what learners will see. Old Markdown chapters render unchanged.

- **Step Content module** ([§7](./00-contracts.md#7-step-content)): `compileStepContent` and `<StepContent>`.
  - Compiled without `next-mdx-remote` (its runtime needs `'unsafe-eval'`, which Platform's production CSP forbids): see [§7](./00-contracts.md#7-step-content).
  - MARKDOWN goes through today's renderer, untouched, including YouTube link embeds.
  - MDX is compiled with JavaScript blocked and only the C7 components allowed: `<Video>`, `<Callout>`, `<CodeTabs>`, `<Checklist>`, `<Image>` and `<Diagram>`. C8 adds `<Quiz>` and `<Playground>`.
- **Field:** `contentFormat` ([§3](./00-contracts.md#3-course-step-fields)). Steps without it are MARKDOWN. New steps created in Admin default to MDX.
- **Save:** step create, update and bulk routes compile the content and refuse with `400` and `{ message, line, column }` when it fails. Bundle import does the same (C14).
- **Learn page:** compiles the open step on the server (in page props, or the step read) and renders it with `<StepContent>`. A compile failure of already-stored content shows a friendly "This step couldn't be displayed" card, and is reported to Sentry with the course and step id. The rest of the page keeps working.
- **Admin step editor:**
  - A Format toggle (MDX / Markdown).
  - A split editor with the MDX text on the left and a live preview on the right, debounced. The preview calls `POST /api/v1/admin/shiksha/compile` and renders with the same `<StepContent>`.
  - A component cheat-sheet with insertable snippets.
  - Errors show inline with their line number.
- **String props only:** every component takes string-literal props and child elements, never `{...}` expressions, which the compiler refuses ([§7](./00-contracts.md#7-step-content)). Components validate their props when compiling.
- **Video:** `<Video provider="youtube" id="…">` renders a privacy-enhanced (`youtube-nocookie`), lazy-loaded embed with its title.
- **Diagram:** Mermaid is rendered in the browser, lazy-loaded, with the source shown if rendering fails.
- Every component works in both light and dark themes and on mobile.

### Tests to write

1. Unit: MARKDOWN compiles to the same output as today's renderer for a sample of existing chapter content (snapshot of 3 real chapters).
2. Unit: MDX with each C7 component compiles and renders its expected DOM (role or text queries, not snapshots).
3. Unit: MDX with `{alert(1)}`, an `import`, an `export`, an `onClick` prop, an expression prop (`items={[...]}`) or an unknown component fails to compile, or renders no script and no handler.
4. Unit: `<Checklist>` renders its child Markdown list, and `<Video start="90">` parses the string to seconds.
5. Unit: a syntax error returns `ok: false` with the right line number.
6. Integration: creating or updating a step with broken MDX returns `400` with the error and stores nothing. Valid MDX is stored with `contentFormat: "MDX"`.
7. Integration: the compile route is admin-only.
8. Unit (Admin): the editor shows the preview, and shows an inline error with its line for broken MDX.
9. Unit (Platform): a stored step that fails to compile renders the fallback card, not an error page.

## Acceptance criteria

- [ ] New steps can be written in MDX with the C7 components, previewed live in Admin, and rendered identically on the learn page.
- [ ] Existing Markdown chapters render exactly as before.
- [ ] Broken MDX can't be saved, and stored content that breaks never crashes the learn page.
- [ ] MDX can't run JavaScript.
- [ ] Tests 1–9 pass.

## Blocked by

- [C2](./02-course-editor.md)
