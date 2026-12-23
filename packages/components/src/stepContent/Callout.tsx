import type { ReactNode } from "react";

const STYLES = {
  INFO: {
    icon: "ℹ️",
    label: "Note",
    className:
      "border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/40",
  },
  TIP: {
    icon: "💡",
    label: "Tip",
    className:
      "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40",
  },
  WARNING: {
    icon: "⚠️",
    label: "Warning",
    className:
      "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40",
  },
  DANGER: {
    icon: "⛔",
    label: "Careful",
    className:
      "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40",
  },
} as const;

const Callout = ({
  type = "INFO",
  title,
  children,
}: {
  type?: string;
  title?: string;
  children?: ReactNode;
}) => {
  const style = STYLES[type as keyof typeof STYLES] ?? STYLES.INFO;
  return (
    <aside
      role="note"
      aria-label={title || style.label}
      className={`my-5 rounded-xl border-l-4 p-4 text-slate-800 dark:text-slate-100 ${style.className}`}
    >
      <p className="mb-1 flex items-center gap-2 font-semibold">
        <span aria-hidden="true">{style.icon}</span>
        {title || style.label}
      </p>
      <div className="[&>p:last-child]:mb-0">{children}</div>
    </aside>
  );
};

export default Callout;
