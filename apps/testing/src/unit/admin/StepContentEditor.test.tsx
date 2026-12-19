import { StepContentEditor } from "@admin/components/courses/StepContentEditor";
import { compileStepContent } from "@api/lib/services/shiksha/stepContent";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * C7 test 8: the Admin step editor previews MDX exactly as learners will see
 * it (compiled by the API, rendered by the shared StepContent), and shows a
 * broken step's error inline with its line.
 */

const { compileStepPreview } = vi.hoisted(() => ({
  compileStepPreview: vi.fn(),
}));

vi.mock("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

vi.mock("@/api/coursesApi", () => ({ compileStepPreview }));

const Editor = ({ initial = "", format = "MDX" as const }) => {
  const [content, setContent] = useState(initial);
  const [contentFormat, setFormat] = useState<"MDX" | "MARKDOWN">(format);
  return (
    <StepContentEditor
      content={content}
      format={contentFormat}
      onContentChange={setContent}
      onFormatChange={setFormat}
    />
  );
};

const typeContent = (value: string) =>
  fireEvent.change(screen.getByLabelText("Step content *"), {
    target: { value },
  });

describe("Admin step content editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The real compiler, as the API's compile route would run it.
    compileStepPreview.mockImplementation(
      async (content: string, format: "MDX") =>
        compileStepContent(content, format),
    );
  });

  it("previews MDX with the shared renderer", async () => {
    render(<Editor />);

    typeContent(
      '<Callout type="TIP" title="Pro tip">Write tests first.</Callout>',
    );

    expect(
      await screen.findByRole("note", { name: "Pro tip" }, { timeout: 2000 }),
    ).toHaveTextContent("Write tests first.");
    expect(compileStepPreview).toHaveBeenLastCalledWith(
      '<Callout type="TIP" title="Pro tip">Write tests first.</Callout>',
      "MDX",
    );
  });

  it("shows a broken step's error inline with its line", async () => {
    render(<Editor />);

    typeContent("# Title\n\nIntro\n\n<Quizz />");

    expect(
      await screen.findByRole("alert", {}, { timeout: 2000 }),
    ).toHaveTextContent("Line 5: Unknown component <Quizz>");
    expect(screen.getByLabelText("Step content *")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("inserts each next snippet after the one before it", async () => {
    render(<Editor />);
    const textarea = screen.getByLabelText(
      "Step content *",
    ) as HTMLTextAreaElement;

    typeContent("# Title\n\nIntro");
    textarea.setSelectionRange("# Title".length, "# Title".length);
    fireEvent.click(screen.getByRole("button", { name: "Callout" }));
    fireEvent.click(screen.getByRole("button", { name: "Video" }));

    const { value } = textarea;
    const order = ["# Title", "<Callout", "<Video", "Intro"].map((part) =>
      value.indexOf(part),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(textarea).toHaveFocus();
  });

  it("inserts a component snippet and doesn't compile Markdown", async () => {
    render(<Editor format="MARKDOWN" />);

    expect(
      screen.queryByRole("button", { name: "Video" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "MDX" }));
    fireEvent.click(screen.getByRole("button", { name: "Video" }));

    expect(
      (screen.getByLabelText("Step content *") as HTMLTextAreaElement).value,
    ).toContain('<Video provider="youtube"');
    await waitFor(() => expect(compileStepPreview).toHaveBeenCalled(), {
      timeout: 2000,
    });
    expect(
      compileStepPreview.mock.calls.every(([, format]) => format === "MDX"),
    ).toBe(true);
  });
});
