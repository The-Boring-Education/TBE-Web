import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
  useState,
} from "react";

type CodeBlockProps = {
  "data-title"?: string;
  "data-language"?: string;
};

/** Fenced code blocks shown as tabs, labelled by each block's title="…" (or its language). */
const CodeTabs = ({ children }: { children?: ReactNode }) => {
  const blocks = Children.toArray(children).filter(
    (child): child is ReactElement<CodeBlockProps> => isValidElement(child),
  );
  const [active, setActive] = useState(0);
  const baseId = useId();

  if (!blocks.length) return null;

  const labelOf = (block: ReactElement<CodeBlockProps>, index: number) =>
    block.props["data-title"] ||
    block.props["data-language"] ||
    `Tab ${index + 1}`;

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
      <div
        role="tablist"
        aria-label="Code"
        className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 dark:border-slate-700 dark:bg-slate-900"
      >
        {blocks.map((block, index) => (
          <button
            key={`${baseId}-tab-${index}`}
            id={`${baseId}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls={`${baseId}-panel-${index}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight")
                setActive((active + 1) % blocks.length);
              if (event.key === "ArrowLeft")
                setActive((active - 1 + blocks.length) % blocks.length);
            }}
            className={`whitespace-nowrap px-3 py-2 text-xs font-medium ${
              index === active
                ? "border-b-2 border-primary text-slate-900 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            {labelOf(block, index)}
          </button>
        ))}
      </div>
      {blocks.map((block, index) => (
        <div
          key={`${baseId}-panel-${index}`}
          id={`${baseId}-panel-${index}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${index}`}
          hidden={index !== active}
          className="[&>pre]:m-0 [&>pre]:rounded-none"
        >
          {block}
        </div>
      ))}
    </div>
  );
};

export default CodeTabs;
