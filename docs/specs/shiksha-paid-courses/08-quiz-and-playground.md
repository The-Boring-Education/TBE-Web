# C8: Quiz and Playground in MDX

**Type:** AFK · **Label:** ready-for-agent · **Status:** todo · **User stories:** 21, 22

## Parent

Index: [README](./README.md) · Contracts: [00-contracts.md](./00-contracts.md#7-step-content)

## What to build

Two interactive MDX components ([§7](./00-contracts.md#7-step-content)).

- **`<Quiz>`**: an inline self-check, written with child elements ([§7](./00-contracts.md#7-step-content)):

  ```mdx
  <Quiz>
    <Question
      text="What does `git add` do?"
      answer="2"
      explanation="It stages changes for the next commit."
    >
      <Option>Creates a commit</Option>
      <Option>Stages changes</Option>
      <Option>Pushes to GitHub</Option>
    </Question>
  </Quiz>
  ```

  - **All questions at once**, each answered on its own (decided in C8). The learner picks an option with native radio buttons (arrow keys and Space work), presses **Check answer**, sees right or wrong, the explanation and (when wrong) the right option, and can **Try again**. A `code` span in `text`/`explanation` (backticks) renders as code.
  - Nothing is sent to the server or stored, and no points are awarded.
  - Structure and props are validated when compiling: 1–10 questions, 2–6 options, and `answer` must be a 1-based number within the options. Invalid input is a compile error, so Admin can't save it.
  - Questions and options are keyboard-accessible, with ARIA radio semantics.

- **`<Playground template="react">`** with fenced code blocks as children, one per file (` ```jsx file=/App.js active `): Sandpack (`@codesandbox/sandpack-react`) with an editor and a preview, for web templates only.
  - It's lazy-loaded when it scrolls into view, so pages without one don't pay for it.
  - It has Reset and "Open in CodeSandbox" buttons.
  - Edits are not saved.
  - Anything outside the [§7](./00-contracts.md#7-step-content) templates is a compile error.
  - Where Sandpack can't load (offline or blocked), the files show as read-only code with a copy button. The same read-only view shows before it scrolls into view.
  - The compiler collects the code blocks into one `files` prop (JSON of `{ "/App.js": { code, active? } }`); a block needs `file=/path`, names must be unique, at most 20 files.
  - Platform's CSP allows Sandpack's bundler iframe (`frame-src https://*.codesandbox.io`) and "Open in CodeSandbox" (`form-action https://codesandbox.io`).
- Both appear in the Admin cheat-sheet with snippets.

### Tests to write

1. Unit: Quiz marks right and wrong answers, shows the explanation, allows retry, and makes no network call.
2. Unit: Quiz is operable by keyboard only.
3. Unit: an invalid Quiz (no questions, one option, `answer` out of range or not a number) fails to compile.
4. Unit: Playground renders its lazy placeholder until it's in view, then mounts Sandpack (mocked) with the files built from its code-block children and the template.
5. Unit: an unsupported Playground template fails to compile. When Sandpack fails to load, the fallback shows the code with a copy button.

## Acceptance criteria

- [ ] Authors can add self-check quizzes and web playgrounds to MDX steps.
- [ ] Quizzes store nothing and award nothing.
- [ ] Playgrounds load only when needed and degrade to readable code.
- [ ] Tests 1–5 pass.

## Blocked by

- [C7](./07-mdx-step-content.md)
