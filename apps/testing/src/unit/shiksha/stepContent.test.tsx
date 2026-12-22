import { compileStepContent } from "@api/lib/services/shiksha/stepContent";
import { MDXRenderer } from "@tbe/components";
import { StepContent } from "@tbe/components/step-content";
import { render, screen, waitFor, within } from "@testing-library/react";
import { readdirSync, readFileSync } from "fs";
import path from "path";
import { describe, expect, it, vi } from "vitest";

/**
 * C7 tests 1–5: Step Content compiles MDX into a tree that renders with the
 * allowlisted components and nothing else, and leaves Markdown untouched.
 */

vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    render: vi.fn(async () => ({
      svg: '<svg data-testid="mermaid-svg"><text>rendered</text></svg>',
    })),
  },
}));

const compileMdx = (content: string) => {
  const result = compileStepContent(content, "MDX");
  if (!result.ok)
    throw new Error(`Expected MDX to compile: ${result.error.message}`);
  if (result.compiled.format !== "MDX") throw new Error("Expected an MDX tree");
  return result.compiled;
};

const renderMdx = (content: string) =>
  render(<StepContent compiled={compileMdx(content)} />);

const errorOf = (content: string) => {
  const result = compileStepContent(content, "MDX");
  expect(result.ok).toBe(false);
  return result.ok ? null : result.error;
};

const CHAPTERS_DIR = path.resolve(__dirname, "../../fixtures/shiksha-chapters");
const realChapters = readdirSync(CHAPTERS_DIR).map((file) => ({
  file,
  content: readFileSync(path.join(CHAPTERS_DIR, file), "utf8"),
}));

describe("Step Content: Markdown stays exactly as today (test 1)", () => {
  it.each(realChapters)(
    "passes $file through unchanged and renders it identically with today's renderer",
    ({ content }) => {
      const result = compileStepContent(content, "MARKDOWN");
      expect(result).toEqual({
        ok: true,
        compiled: { format: "MARKDOWN", markdown: content },
      });

      const today = render(<MDXRenderer mdxSource={content} />).container
        .innerHTML;
      const viaStepContent = render(
        <MDXRenderer
          mdxSource={
            result.ok && result.compiled.format === "MARKDOWN"
              ? result.compiled.markdown
              : ""
          }
        />,
      ).container.innerHTML;
      expect(viaStepContent).toBe(today);
    },
  );

  it("treats a step with no format as Markdown", () => {
    expect(compileStepContent("# Hi <3 {x}")).toMatchObject({
      ok: true,
      compiled: { format: "MARKDOWN" },
    });
  });

  it("would reject at least one real chapter as MDX, which is why old chapters stay Markdown", () => {
    const failures = realChapters.filter(
      ({ content }) => !compileStepContent(content, "MDX").ok,
    );
    expect(failures.length).toBeGreaterThan(0);
  });
});

describe("Step Content: each component renders (test 2)", () => {
  it("renders Markdown basics, GFM tables and code", () => {
    renderMdx(
      "# Title\n\nSome **bold** text.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n```js\nconst x = 1;\n```",
    );
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("const x = 1;")).toHaveClass("language-js");
  });

  it("renders <Video> as a privacy-enhanced, lazy YouTube embed", () => {
    renderMdx('<Video provider="youtube" id="dQw4w9WgXcQ" title="Intro" />');
    const frame = screen.getByTitle("Intro");
    expect(frame.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    );
    expect(frame).toHaveAttribute("loading", "lazy");
  });

  it("renders <Callout> with its title and Markdown children", () => {
    renderMdx(
      '<Callout type="WARNING" title="Careful">\n\nDon\'t **skip** this.\n\n</Callout>',
    );
    const note = screen.getByRole("note", { name: "Careful" });
    expect(within(note).getByText("skip").tagName).toBe("STRONG");
  });

  it("renders <CodeTabs> as tabs labelled by each block's title", () => {
    renderMdx(
      '<CodeTabs>\n\n```js title="index.js"\nconsole.log(1)\n```\n\n```py title="main.py"\nprint(1)\n```\n\n</CodeTabs>',
    );
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["index.js", "main.py"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText("print(1)").closest("[role=tabpanel]"),
    ).toHaveAttribute("hidden");
  });

  it("renders <Image> with alt text and a caption", () => {
    renderMdx(
      '<Image src="https://cdn.example.com/a.png" alt="A diagram" caption="Figure 1" />',
    );
    expect(screen.getByAltText("A diagram")).toHaveAttribute(
      "src",
      "https://cdn.example.com/a.png",
    );
    expect(screen.getByText("Figure 1")).toBeInTheDocument();
  });

  it("renders <Diagram> with Mermaid, showing the source until it's drawn", async () => {
    renderMdx(
      "<Diagram>\n\n```mermaid\ngraph LR\n  A --> B\n```\n\n</Diagram>",
    );
    expect(screen.getByText(/graph LR/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId("mermaid-svg")).toBeInTheDocument(),
    );
  });
});

describe("Step Content: nothing can run (test 3)", () => {
  it.each([
    ["an expression", "Hello {alert(1)}", /expressions aren't allowed/],
    ["an import", 'import X from "x"\n\n# Hi', /import and export/],
    ["an export", "export const a = 1\n\n# Hi", /import and export/],
    [
      "an event handler",
      '<Callout onClick="alert(1)">Hi</Callout>',
      /event handlers/,
    ],
    [
      "an expression prop",
      "<Checklist items={[1, 2]}>\n\n- a\n\n</Checklist>",
      /no prop "items"|must be a string/,
    ],
    [
      "an expression value",
      '<Video provider="youtube" id={"abc"} />',
      /must be a string/,
    ],
    ["a spread prop", "<Callout {...props}>Hi</Callout>", /spread props/],
    ["an unknown component", "<Quizz />", /Unknown component <Quizz>/],
    ["a script tag", "<script>alert(1)</script>", /Unknown component <script>/],
    [
      "an iframe",
      '<iframe src="https://evil.example" />',
      /Unknown component <iframe>/,
    ],
  ])("refuses %s", (_label, content, message) => {
    expect(errorOf(content)?.message).toMatch(message);
  });

  it("drops javascript: and data: link targets but keeps safe ones", () => {
    renderMdx(
      "[bad](javascript:alert(1)) [worse](data:text/html,x) [good](https://tbe.dev)",
    );
    expect(screen.getByText("bad")).not.toHaveAttribute("href");
    expect(screen.getByText("worse")).not.toHaveAttribute("href");
    expect(screen.getByText("good")).toHaveAttribute("href", "https://tbe.dev");
  });

  it("produces a tree with no script elements or event handlers", () => {
    const tree = JSON.stringify(
      compileMdx('# Hi\n\n<Callout type="TIP">Hello</Callout>'),
    );
    expect(tree).not.toMatch(/script|"on[A-Z]/i);
  });

  it("validates component props", () => {
    expect(
      errorOf('<Video provider="vimeo" id="dQw4w9WgXcQ" />')?.message,
    ).toMatch(/provider> must be one of youtube/);
    expect(errorOf('<Image src="http://x.png" alt="x" />')?.message).toMatch(
      /https/,
    );
    expect(errorOf('<Image src="https://x.png" />')?.message).toMatch(
      /needs alt/,
    );
    expect(errorOf('<Callout type="NOTE">x</Callout>')?.message).toMatch(
      /INFO, TIP, WARNING, DANGER/,
    );
    expect(
      errorOf("<Diagram>\n\n```js\nx\n```\n\n</Diagram>")?.message,
    ).toMatch(/mermaid/);
  });
});

describe("Step Content: components are blocks", () => {
  it("renders a one-line component as a block, not inside a paragraph", () => {
    const { container } = renderMdx('<Callout type="TIP">Hi</Callout>');
    expect(screen.getByRole("note").closest("p")).toBeNull();
    expect(container.querySelector("p aside")).toBeNull();
  });

  it("refuses a component inside a sentence", () => {
    expect(
      errorOf('Watch <Video provider="youtube" id="dQw4w9WgXcQ" /> now')
        ?.message,
    ).toMatch(/must be on its own line/);
  });
});

describe("Step Content: string props and children (test 4)", () => {
  it("renders <Checklist>'s child Markdown list", () => {
    renderMdx(
      "<Checklist>\n\n- Install Node\n- Create the project\n\n</Checklist>",
    );
    const items = screen
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(items).toEqual(["Install Node", "Create the project"]);
  });

  it('parses <Video start="90"> as 90 seconds', () => {
    renderMdx(
      '<Video provider="youtube" id="dQw4w9WgXcQ" title="Clip" start="90" />',
    );
    expect(screen.getByTitle("Clip").getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=90",
    );
    expect(
      errorOf('<Video provider="youtube" id="dQw4w9WgXcQ" start="1:30" />')
        ?.message,
    ).toMatch(/whole number of seconds/);
  });
});

describe("Step Content: errors point at the line (test 5)", () => {
  it("reports the line of a syntax error", () => {
    const error = errorOf("# Title\n\nSome text\n\n<Callout>\nnever closed");
    expect(error).toMatchObject({ line: 5, column: 1 });
  });

  it("reports the line of a component it refuses", () => {
    const error = errorOf("# Title\n\nIntro\n\n<Quizz />");
    expect(error).toMatchObject({ line: 5 });
  });
});
