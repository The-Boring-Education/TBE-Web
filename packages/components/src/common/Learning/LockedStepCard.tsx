import { buildCheckoutUrl } from "@tbe/constants";
import type { LockedStepCardProps } from "@tbe/interface";
import { Lock } from "lucide-react";

import CoursePriceTag from "./CoursePriceTag";

/** Shown instead of a Locked Step's content: what it costs and how to unlock it. */
const LockedStepCard = ({
  courseId,
  stepName,
  price,
  compareAtPrice,
  nextHref,
  theme = "light",
}: LockedStepCardProps) => {
  const checkoutHref = buildCheckoutUrl({
    productType: "SHIKSHA",
    productId: courseId,
    next: nextHref,
  });
  const isDark = theme === "dark";

  return (
    <div
      role="region"
      aria-label="Locked chapter"
      className={`w-full rounded-2xl border p-6 sm:p-8 text-center space-y-4 ${
        isDark
          ? "border-[#2A2A32] bg-[#1E1E24] text-white"
          : "border-border bg-card text-foreground"
      }`}
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
        <Lock className="h-5 w-5 text-primary" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h2 className="font-headings text-lg sm:text-xl font-bold">
          {stepName ? `${stepName} is locked` : "This chapter is locked"}
        </h2>
        <p
          className={`text-sm ${isDark ? "text-slate-400" : "text-muted-foreground"}`}
        >
          Unlock the full course to read every chapter and build every project.
        </p>
      </div>
      <div className="text-lg">
        <CoursePriceTag price={price} compareAtPrice={compareAtPrice} />
      </div>
      <a
        href={checkoutHref}
        className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary/90"
      >
        Buy now
      </a>
    </div>
  );
};

export default LockedStepCard;
