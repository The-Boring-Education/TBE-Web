import { buildCheckoutUrl } from "@tbe/constants";
import type { CourseOfferProps, CoursePriceTagProps } from "@tbe/interface";
import { isPaidCourse } from "@tbe/utils";
import { useEffect, useState } from "react";

const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export const useCurrentOffer = (
  coupon: CoursePriceTagProps["featuredCoupon"],
) => {
  const [, refresh] = useState(0);
  const expires = coupon?.expiresAt ? Date.parse(coupon.expiresAt) : Infinity;
  useEffect(() => {
    if (!Number.isFinite(expires)) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const remaining = expires - Date.now();
      if (remaining <= 0) refresh((value) => value + 1);
      else timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [expires]);
  return expires > Date.now() ? coupon : null;
};

const Price = ({
  price,
  compareAtPrice,
  featuredCoupon: offer,
  className = "",
  themed = false,
}: CoursePriceTagProps & { themed?: boolean }) => {
  if (!isPaidCourse({ price })) {
    return (
      <span
        className={`inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 ${className}`}
      >
        Free
      </span>
    );
  }

  const original = offer ? price : compareAtPrice;
  const final = offer?.finalAmount ?? (price as number);

  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      <span
        className={themed ? "text-2xl font-bold" : "font-bold text-foreground"}
      >
        {formatRupees(final)}
      </span>
      {typeof original === "number" && original > final && (
        <s className={themed ? "opacity-80" : "text-xs text-muted-foreground"}>
          {formatRupees(original)}
        </s>
      )}
    </span>
  );
};

const CoursePriceTag = ({ featuredCoupon, ...price }: CoursePriceTagProps) => {
  const offer = useCurrentOffer(featuredCoupon);
  return <Price {...price} featuredCoupon={offer} />;
};

export const CourseOffer = ({
  checkout,
  featuredCoupon,
  themed = false,
  ...price
}: CourseOfferProps) => {
  const offer = useCurrentOffer(featuredCoupon);
  return (
    <div
      className={`flex flex-col gap-3 ${themed ? "items-start" : "items-center"}`}
    >
      <Price {...price} featuredCoupon={offer} themed={themed} />
      {offer && (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
          Launch offer: {formatRupees(offer.finalAmount)} with {offer.code}
          {offer.expiresAt && (
            <time
              className="block text-xs font-normal"
              dateTime={offer.expiresAt}
            >
              Ends{" "}
              {new Date(offer.expiresAt).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST
            </time>
          )}
        </div>
      )}
      {checkout && (
        <a
          className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary/90"
          href={buildCheckoutUrl({
            productType: "SHIKSHA",
            productId: checkout.courseId,
            next: checkout.nextHref,
            coupon: offer?.code,
          })}
        >
          Buy now
        </a>
      )}
    </div>
  );
};

export default CoursePriceTag;
