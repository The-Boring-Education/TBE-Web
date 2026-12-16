import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
  useState,
} from "react";

/**
 * An inline self-check. Every question is shown at once and answered on its
 * own: pick an option (radio buttons, so arrow keys and Space work), press
 * "Check answer", see right or wrong with the explanation, and try again.
 * Nothing is sent to the server, stored or scored.
 */

/** Renders `code` spans in a question's plain-text prop. */
const withInlineCode = (text: string) =>
  text
    .split(/(`[^`]+`)/g)
    .map((part, index) =>
      part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
        <code key={index}>{part.slice(1, -1)}</code>
      ) : (
        <Fragment key={index}>{part}</Fragment>
      ),
    );

/** One answer choice. Question reads its children as the label. */
export const Option = ({ children }: { children?: ReactNode }) => (
  <>{children}</>
);

interface QuestionProps {
  text: string;
  /** 1-based index of the right option (validated when the step is compiled). */
  answer: string;
  explanation?: string;
  children?: ReactNode;
  /** Set by Quiz. */
  number?: number;
}

export const Question = ({
  text,
  answer,
  explanation,
  children,
  number = 1,
}: QuestionProps) => {
  const options = Children.toArray(children).filter(
    (child): child is ReactElement<{ children?: ReactNode }> =>
      isValidElement(child),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const groupName = useId();
  const correctIndex = Number(answer) - 1;
  const isCorrect = checked && selected === correctIndex;

  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <legend className="px-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
        <span className="mr-1 text-slate-500">Q{number}.</span>
        {withInlineCode(text)}
      </legend>

      <div
        role="radiogroup"
        aria-label={`Question ${number} options`}
        className="space-y-2"
      >
        {options.map((option, index) => {
          const isChosen = selected === index;
          const showResult = checked && isChosen;
          return (
            <label
              key={index}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors ${
                showResult
                  ? isCorrect
                    ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                    : "border-red-400 bg-red-50 dark:bg-red-950/40"
                  : isChosen
                    ? // Neutral, not `primary`: on Platform that's the brand red and reads as "wrong".
                      "border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-800"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              }`}
            >
              <input
                type="radio"
                name={groupName}
                checked={isChosen}
                disabled={checked}
                onChange={() => setSelected(index)}
                className="h-4 w-4 accent-current"
              />
              <span>{option.props.children}</span>
            </label>
          );
        })}
      </div>

      <div aria-live="polite">
        {checked && (
          <div
            className={`rounded-lg px-3 py-2 text-sm ${
              isCorrect
                ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100"
            }`}
          >
            <p className="font-semibold">
              {isCorrect ? "Correct!" : "Not quite."}
            </p>
            {explanation && (
              <p className="mt-1">{withInlineCode(explanation)}</p>
            )}
          </div>
        )}
      </div>

      {checked ? (
        <button
          type="button"
          onClick={() => {
            setChecked(false);
            setSelected(null);
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Try again
        </button>
      ) : (
        <button
          type="button"
          disabled={selected === null}
          onClick={() => setChecked(true)}
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Check answer
        </button>
      )}
      {/* After a wrong answer, say which option was right. */}
      {checked &&
        !isCorrect &&
        Number.isInteger(correctIndex) &&
        options[correctIndex] && (
          <p className="text-xs text-slate-500">
            Right answer: {options[correctIndex].props.children}
          </p>
        )}
    </fieldset>
  );
};

export const Quiz = ({ children }: { children?: ReactNode }) => {
  const questions = Children.toArray(children).filter(isValidElement);
  return (
    <section aria-label="Quiz" className="my-6 space-y-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Check yourself · not graded
      </p>
      {questions.map((question, index) =>
        cloneElement(question as ReactElement<QuestionProps>, {
          key: index,
          number: index + 1,
        }),
      )}
    </section>
  );
};
