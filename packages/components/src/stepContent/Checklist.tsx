import type { ReactNode } from "react";

/** A Markdown list shown as a checklist. Display only: nothing is stored. */
const Checklist = ({ children }: { children?: ReactNode }) => (
  <div
    className="my-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0 [&_ol]:m-0 [&_ol]:list-none [&_ol]:p-0 [&_li]:relative [&_li]:pl-7 [&_li]:my-1.5 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:content-['✓'] [&_li]:before:font-bold [&_li]:before:text-emerald-600"
    data-component="checklist"
  >
    {children}
  </div>
);

export default Checklist;
