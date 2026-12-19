/** Shown instead of a stored step whose content no longer compiles; the rest of the page keeps working. */
const StepContentUnavailable = () => (
  <div
    role="alert"
    className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
  >
    <p className="font-semibold">This step couldn&apos;t be displayed</p>
    <p className="mt-1">
      We&apos;ve been told about it and will fix it soon. You can carry on with
      the other steps meanwhile.
    </p>
  </div>
);

export default StepContentUnavailable;
