import { compileStepContent } from "@api/lib/services/shiksha/stepContent";
import { StepContent } from "@tbe/components/step-content";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * C8 tests 1–5: <Quiz> is a keyboard-accessible self-check that stores and
 * sends nothing; <Playground> loads Sandpack only when on screen and falls back
 * to readable code; invalid Quiz/Playground MDX never compiles.
 */

const sandpack = vi.hoisted(() => ({
  providerProps: [] as Record<string, unknown>[],
  fail: false,
}));

vi.mock("@codesandbox/sandpack-react", () => ({
  SandpackProvider: (props: {
    children: ReactNode;
    template: string;
    files: object;
  }) => {
    if (sandpack.fail) throw new Error("Sandpack unavailable");
    sandpack.providerProps.push(props);
    return <div data-testid="sandpack">{props.children}</div>;
  },
  SandpackLayout: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  SandpackCodeEditor: () => <div>editor</div>,
  SandpackPreview: () => <div>preview</div>,
  OpenInCodeSandboxButton: () => (
    <button type="button">Open in CodeSandbox</button>
  ),
  useSandpack: () => ({ sandpack: { resetAllFiles: vi.fn() } }),
}));

const compileMdx = (content: string) => {
  const result = compileStepContent(content, "MDX");
  if (!result.ok || result.compiled.format !== "MDX") {
    throw new Error(`Expected MDX to compile: ${JSON.stringify(result)}`);
  }
  return result.compiled;
};

const errorOf = (content: string) => {
  const result = compileStepContent(content, "MDX");
  expect(result.ok).toBe(false);
  return result.ok ? "" : result.error.message;
};

const QUIZ = `<Quiz>
  <Question
    text="What does \`git add\` do?"
    answer="2"
    explanation="It stages changes for the next commit."
  >
    <Option>Creates a commit</Option>
    <Option>Stages changes</Option>
    <Option>Pushes to GitHub</Option>
  </Question>
  <Question text="Is HTML a programming language?" answer="1">
    <Option>No</Option>
    <Option>Yes</Option>
  </Question>
</Quiz>`;

const question = (number: number) =>
  screen.getByRole("group", { name: new RegExp(`^Q${number}\\.`) });

describe("<Quiz> (tests 1–3)", () => {
  const fetchSpy = vi.fn();
  const xhrOpen = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    xhrOpen.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(xhrOpen);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("marks a wrong answer, shows the explanation, allows retry, then marks it right, without any network call", () => {
    render(<StepContent compiled={compileMdx(QUIZ)} />);
    const q1 = question(1);
    expect(within(q1).getByText("git add").tagName).toBe("CODE");

    fireEvent.click(within(q1).getByLabelText("Creates a commit"));
    fireEvent.click(within(q1).getByRole("button", { name: "Check answer" }));
    expect(within(q1).getByText("Not quite.")).toBeInTheDocument();
    expect(
      within(q1).getByText("It stages changes for the next commit."),
    ).toBeInTheDocument();
    expect(
      within(q1).getByText("Right answer: Stages changes"),
    ).toBeInTheDocument();

    fireEvent.click(within(q1).getByRole("button", { name: "Try again" }));
    fireEvent.click(within(q1).getByLabelText("Stages changes"));
    fireEvent.click(within(q1).getByRole("button", { name: "Check answer" }));
    expect(within(q1).getByText("Correct!")).toBeInTheDocument();

    // Each question is independent.
    expect(
      within(question(2)).queryByText(/Correct!|Not quite/),
    ).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpen).not.toHaveBeenCalled();
  });

  // Platform's `primary` is the brand red, so a chosen option styled with it read as "wrong" before any check.
  it("doesn't colour a chosen option like a result until it's checked", () => {
    render(<StepContent compiled={compileMdx(QUIZ)} />);
    const q1 = question(1);
    const label = (name: string) =>
      within(q1).getByLabelText(name).closest("label") as HTMLElement;
    const resultColours = /\b(?:border|bg)-(?:primary|red|emerald)\b/;

    fireEvent.click(within(q1).getByLabelText("Creates a commit"));
    expect(label("Creates a commit").className).not.toMatch(resultColours);

    fireEvent.click(within(q1).getByRole("button", { name: "Check answer" }));
    expect(label("Creates a commit").className).toMatch(/\bborder-red-/);
  });

  it("can't be checked before an option is chosen", () => {
    render(<StepContent compiled={compileMdx(QUIZ)} />);
    expect(
      within(question(2)).getByRole("button", { name: "Check answer" }),
    ).toBeDisabled();
  });

  it("is operable by keyboard only (test 2)", async () => {
    const user = userEvent.setup();
    render(<StepContent compiled={compileMdx(QUIZ)} />);
    const q1 = question(1);

    await user.tab();
    expect(within(q1).getByLabelText("Creates a commit")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(within(q1).getByLabelText("Stages changes")).toBeChecked();
    await user.tab();
    expect(
      within(q1).getByRole("button", { name: "Check answer" }),
    ).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(within(q1).getByText("Correct!")).toBeInTheDocument();
  });

  it.each([
    ["no questions", "<Quiz>\n</Quiz>", /must contain only <Question>/],
    [
      "one option",
      '<Quiz>\n<Question text="Q" answer="1">\n<Option>A</Option>\n</Question>\n</Quiz>',
      /2 to 6 options/,
    ],
    [
      "seven options",
      `<Quiz>\n<Question text="Q" answer="1">\n${"<Option>A</Option>\n".repeat(7)}</Question>\n</Quiz>`,
      /2 to 6 options/,
    ],
    [
      "an answer out of range",
      '<Quiz>\n<Question text="Q" answer="3">\n<Option>A</Option>\n<Option>B</Option>\n</Question>\n</Quiz>',
      /must be between 1 and 2/,
    ],
    [
      "an answer that isn't a number",
      '<Quiz>\n<Question text="Q" answer="B">\n<Option>A</Option>\n<Option>B</Option>\n</Question>\n</Quiz>',
      /number of the right option/,
    ],
    [
      "a missing answer",
      '<Quiz>\n<Question text="Q">\n<Option>A</Option>\n<Option>B</Option>\n</Question>\n</Quiz>',
      /needs answer/,
    ],
    [
      "a Question outside a Quiz",
      '<Question text="Q" answer="1">\n<Option>A</Option>\n<Option>B</Option>\n</Question>',
      /only be used directly inside <Quiz>/,
    ],
    [
      "an Option outside a Question",
      "<Quiz>\n<Option>A</Option>\n</Quiz>",
      /only be used directly inside <Question>|only <Question>/,
    ],
    [
      "text inside a Quiz",
      "<Quiz>\nJust text\n</Quiz>",
      /must contain only <Question>/,
    ],
  ])("refuses a Quiz with %s (test 3)", (_label, content, message) => {
    expect(errorOf(content)).toMatch(message);
  });

  it("refuses more than 10 questions", () => {
    const q =
      '<Question text="Q" answer="1">\n<Option>A</Option>\n<Option>B</Option>\n</Question>\n';
    expect(errorOf(`<Quiz>\n${q.repeat(11)}</Quiz>`)).toMatch(
      /at most 10 questions/,
    );
  });
});

const PLAYGROUND =
  '<Playground template="react">\n\n```jsx file=/App.js active\nexport default () => <h1>Hi</h1>;\n```\n\n```css file=/styles.css\nh1 { color: red }\n```\n\n</Playground>';

describe("<Playground> (tests 4–5)", () => {
  let intersect: (() => void) | null = null;

  beforeEach(() => {
    sandpack.providerProps = [];
    sandpack.fail = false;
    intersect = null;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {
          intersect = () => callback([{ isIntersecting: true }]);
        }
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("shows its files until it's in view, then mounts Sandpack with them and the template (test 4)", async () => {
    render(<StepContent compiled={compileMdx(PLAYGROUND)} />);

    expect(
      screen.getByText("Scroll here to load the live playground."),
    ).toBeInTheDocument();
    expect(screen.getByText("/App.js")).toBeInTheDocument();
    expect(screen.queryByTestId("sandpack")).not.toBeInTheDocument();

    act(() => intersect?.());

    expect(await screen.findByTestId("sandpack")).toBeInTheDocument();
    expect(sandpack.providerProps[0]).toMatchObject({
      template: "react",
      files: {
        "/App.js": { code: "export default () => <h1>Hi</h1>;", active: true },
        "/styles.css": { code: "h1 { color: red }" },
      },
    });
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Open in CodeSandbox" }),
    ).toBeInTheDocument();
  });

  it("falls back to read-only code with a copy button when Sandpack can't run (test 5)", async () => {
    sandpack.fail = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    render(<StepContent compiled={compileMdx(PLAYGROUND)} />);

    act(() => intersect?.());

    expect(await screen.findByText(/couldn't load here/)).toBeInTheDocument();
    const copyButtons = screen.getAllByRole("button", { name: "Copy" });
    expect(copyButtons).toHaveLength(2);
    fireEvent.click(copyButtons[1]!);
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("h1 { color: red }"),
    );
    vi.restoreAllMocks();
  });

  it.each([
    [
      "an unsupported template",
      PLAYGROUND.replace('template="react"', 'template="angular"'),
      /must be one of vanilla, vanilla-ts, react, react-ts, static/,
    ],
    [
      "no template",
      PLAYGROUND.replace(' template="react"', ""),
      /needs template/,
    ],
    [
      "a block without a file",
      '<Playground template="react">\n\n```jsx\nx\n```\n\n</Playground>',
      /needs a file="\/path"/,
    ],
    [
      "duplicate files",
      '<Playground template="react">\n\n```js file=/a.js\n1\n```\n\n```js file=/a.js\n2\n```\n\n</Playground>',
      /different names/,
    ],
    [
      "non-code children",
      '<Playground template="react">\n\nSome text\n\n</Playground>',
      /only fenced code blocks/,
    ],
  ])("refuses a Playground with %s (test 5)", (_label, content, message) => {
    expect(errorOf(content)).toMatch(message);
  });
});
