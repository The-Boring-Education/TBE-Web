import type { CoursePriceTagProps } from "@tbe/interface";
import { isPaidCourse } from "@tbe/utils";

const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** "Free", or the price with the crossed-out original price when there is one. */
const CoursePriceTag = ({
  price,
  compareAtPrice,
  className = "",
}: CoursePriceTagProps) => {
  if (!isPaidCourse({ price })) {
    return (
      <span
        className={`inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 ${className}`}
      >
        Free
      </span>
    );
  }

  const showCompareAt =
    typeof compareAtPrice === "number" && compareAtPrice > (price as number);

  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      <span className="font-bold text-foreground">
        {formatRupees(price as number)}
      </span>
      {showCompareAt && (
        <s className="text-xs text-muted-foreground">
          {formatRupees(compareAtPrice)}
        </s>
      )}
    </span>
  );
};

export default CoursePriceTag;
