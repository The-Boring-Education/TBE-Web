import type { CompiledStep } from "@tbe/interface";
import type { Root } from "hast";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { type ComponentType, useMemo } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

import Callout from "./Callout";
import Checklist from "./Checklist";
import CodeTabs from "./CodeTabs";
import Diagram from "./Diagram";
import Playground from "./Playground";
import { Option, Question, Quiz } from "./Quiz";
import StepImage from "./StepImage";
import Video from "./Video";

/** The only components an MDX step can use (the API refuses anything else). */
const COMPONENTS: Record<string, ComponentType<never>> = {
  Video,
  Callout,
  CodeTabs,
  Checklist,
  Image: StepImage,
  Diagram,
  Quiz,
  Question,
  Option,
  Playground,
};

const TYPOGRAPHY = [
  "text-[15px] leading-7 text-slate-800 dark:text-slate-200 break-words",
  "[&_h1]:mt-8 [&_h1]:mb-3 [&_h1]:text-2xl [&_h1]:font-bold",
  "[&_h2]:mt-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold",
  "[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold",
  "[&_p]:my-3 [&_a]:text-primary [&_a]:underline [&_strong]:font-semibold [&_em]:italic",
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1",
  "[&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic",
  "[&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-slate-100 [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:text-[0.9em] dark:[&_:not(pre)>code]:bg-slate-800",
  "[&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-900 [&_pre]:p-4 [&_pre]:text-sm [&_pre]:text-slate-100",
  "[&_table]:my-4 [&_table]:w-full [&_table]:text-sm [&_th]:border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border-slate-200 [&_td]:border-slate-200 dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700",
  "[&_hr]:my-6 [&_hr]:border-slate-200 dark:[&_hr]:border-slate-700",
].join(" ");

export interface StepContentProps {
  /** A compiled MDX step from the API. Markdown steps keep using today's renderer. */
  compiled: Extract<CompiledStep, { format: "MDX" }>;
  theme?: "light" | "dark";
  className?: string;
}

/**
 * Renders a compiled MDX step. The tree is data, not code: nothing in it runs,
 * so it works under a CSP without 'unsafe-eval', in Platform and Admin alike.
 */
const StepContent = ({
  compiled,
  theme = "light",
  className = "",
}: StepContentProps) => {
  const content = useMemo(
    () =>
      toJsxRuntime(compiled.tree as Root, {
        Fragment,
        jsx,
        jsxs,
        components: COMPONENTS as never,
        elementAttributeNameCase: "react",
        stylePropertyNameCase: "dom",
      }),
    [compiled.tree],
  );

  return (
    <div className={theme === "dark" ? "dark" : undefined}>
      <div className={`${TYPOGRAPHY} ${className}`} data-testid="step-content">
        {content}
      </div>
    </div>
  );
};

export default StepContent;
