import { StepContent } from "@tbe/components/step-content";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { compileStepPreview } from "@/api/coursesApi";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StepCompileResult, StepContentFormat } from "@/types";

/** Insertable examples of every component an MDX step can use. */
export const MDX_SNIPPETS: { label: string; snippet: string }[] = [
  {
    label: "Video",
    snippet:
      '<Video provider="youtube" id="dQw4w9WgXcQ" title="What we\'ll build" />',
  },
  {
    label: "Callout",
    snippet:
      '<Callout type="TIP" title="Pro tip">\n  Write the test first.\n</Callout>',
  },
  {
    label: "Code tabs",
    snippet:
      '<CodeTabs>\n\n```js title="index.js"\nconsole.log("hi");\n```\n\n```py title="main.py"\nprint("hi")\n```\n\n</CodeTabs>',
  },
  {
    label: "Checklist",
    snippet:
      "<Checklist>\n\n- Install Node\n- Create the project\n\n</Checklist>",
  },
  {
    label: "Image",
    snippet:
      '<Image src="https://ik.imagekit.io/example.png" alt="Describe the image" caption="Optional caption" />',
  },
  {
    label: "Quiz",
    snippet:
      '<Quiz>\n  <Question text="What does `git add` do?" answer="2" explanation="It stages changes for the next commit.">\n    <Option>Creates a commit</Option>\n    <Option>Stages changes</Option>\n    <Option>Pushes to GitHub</Option>\n  </Question>\n</Quiz>',
  },
  {
    label: "Playground",
    snippet:
      '<Playground template="react">\n\n```jsx file=/App.js active\nexport default function App() {\n  return <h1>Hello</h1>;\n}\n```\n\n</Playground>',
  },
  {
    label: "Diagram",
    snippet:
      "<Diagram>\n\n```mermaid\ngraph LR\n  A[Request] --> B[Server]\n```\n\n</Diagram>",
  },
];

const PREVIEW_DELAY_MS = 400;

interface StepContentEditorProps {
  content: string;
  format: StepContentFormat;
  onContentChange: (content: string) => void;
  onFormatChange: (format: StepContentFormat) => void;
  /** An error returned when saving (e.g. the API refused broken MDX). */
  saveError?: { message: string; line?: number } | null;
}

const describe = (error: { message: string; line?: number }) =>
  error.line ? `Line ${error.line}: ${error.message}` : error.message;

/** Writes a step in MDX (with a live preview exactly as learners see it) or Markdown. */
export const StepContentEditor = ({
  content,
  format,
  onContentChange,
  onFormatChange,
  saveError,
}: StepContentEditorProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<StepCompileResult | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const latestRequest = useRef(0);
  const pendingCaret = useRef<number | null>(null);

  useEffect(() => {
    if (format !== "MDX" || !content.trim()) {
      setPreview(null);
      return;
    }
    const requestId = ++latestRequest.current;
    const timer = setTimeout(async () => {
      setIsCompiling(true);
      try {
        const result = await compileStepPreview(content, "MDX");
        if (requestId === latestRequest.current) setPreview(result);
      } catch {
        if (requestId === latestRequest.current) {
          setPreview({
            ok: false,
            error: { message: "Preview unavailable. Check your connection." },
          });
        }
      } finally {
        if (requestId === latestRequest.current) setIsCompiling(false);
      }
    }, PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [content, format]);

  const insertSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? content.length;
    const end = textarea?.selectionEnd ?? content.length;
    const before = content.slice(0, start);
    const spacer = before && !before.endsWith("\n\n") ? "\n\n" : "";
    const inserted = `${before}${spacer}${snippet}\n`;
    pendingCaret.current = inserted.length;
    onContentChange(`${inserted}${content.slice(end)}`);
  };

  // Browsers move the caret when a controlled value changes, so put it back
  // after the inserted snippet: the next snippet then follows this one.
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const caret = pendingCaret.current;
    if (!textarea || caret === null) return;
    pendingCaret.current = null;
    textarea.focus();
    textarea.setSelectionRange(caret, caret);
  }, [content]);

  const error = (preview && !preview.ok ? preview.error : null) ?? saveError;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="step-content">Step content *</Label>
        <div
          role="group"
          aria-label="Content format"
          className="inline-flex rounded-md border"
        >
          {(["MDX", "MARKDOWN"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={format === option}
              onClick={() => onFormatChange(option)}
              className={`px-3 py-1 text-xs font-medium first:rounded-l-md last:rounded-r-md ${
                format === option
                  ? "bg-gray-900 text-white"
                  : "bg-white text-gray-600"
              }`}
            >
              {option === "MDX" ? "MDX" : "Markdown"}
            </button>
          ))}
        </div>
      </div>

      {format === "MDX" && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          aria-label="Insert a component"
        >
          <span className="text-xs text-gray-500">Insert:</span>
          {MDX_SNIPPETS.map(({ label, snippet }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => insertSnippet(snippet)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea
          id="step-content"
          ref={textareaRef}
          value={content}
          onChange={(event) => onContentChange(event.target.value)}
          placeholder={
            format === "MDX"
              ? "# Lesson overview\n\nWrite text, then insert components above."
              : "# Lesson overview\n\nWrite Markdown..."
          }
          rows={18}
          className="font-mono text-sm leading-relaxed"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "step-content-error" : undefined}
        />

        <div
          aria-label="Preview"
          aria-busy={isCompiling}
          className="min-h-[300px] max-h-[520px] overflow-y-auto rounded-md border bg-white p-4"
        >
          {format === "MARKDOWN" ? (
            <div className="whitespace-pre-wrap text-sm text-gray-700">
              {content || (
                <span className="italic text-gray-400">
                  No content written yet
                </span>
              )}
            </div>
          ) : preview?.ok && preview.compiled.format === "MDX" ? (
            <StepContent compiled={preview.compiled} />
          ) : !content.trim() ? (
            <span className="text-sm italic text-gray-400">
              No content written yet
            </span>
          ) : isCompiling ? (
            <span className="text-sm text-gray-400">Rendering preview…</span>
          ) : null}
        </div>
      </div>

      {error && (
        <p
          id="step-content-error"
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {describe(error)}
        </p>
      )}
    </div>
  );
};
