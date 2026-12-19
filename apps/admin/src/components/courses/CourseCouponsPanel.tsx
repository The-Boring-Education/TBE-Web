import { couponDiscountLabel } from "@tbe/constants";
import { useState } from "react";
import { toast } from "sonner";

import { useCoupons, useCourseCoupon, useUpdateCoupon } from "@/api/couponsApi";
import { useUpdateCourse } from "@/api/coursesApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Coupon, Course } from "@/types";

import { CouponDialog, useCouponForm } from "../../pages/CouponsPage";

const statusOf = (coupon: Coupon, price: number) => {
  if (!coupon.isActive) return "Inactive";
  if (Date.parse(coupon.expiryDate) <= Date.now()) return "Expired";
  if (coupon.maxUsage && coupon.currentUsage >= coupon.maxUsage)
    return "Used up";
  if (!price || price < coupon.minimumAmount) return "Price below minimum";
  return "Active";
};

export const CourseCouponsPanel = ({ course }: { course: Course }) => {
  const [search, setSearch] = useState("");
  const { data: coupons, isLoading, isError } = useCoupons();
  const form = useCouponForm(course._id);
  const link = useCourseCoupon(course._id);
  const update = useUpdateCoupon();
  const feature = useUpdateCourse();
  const pending = link.isPending || update.isPending || feature.isPending;
  const run = async (action: Promise<unknown>) => {
    try {
      await action;
      setSearch("");
      toast.success("Course coupons updated");
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(message || "Could not update course coupons");
    }
  };
  const setFeatured = (featuredCouponId: string | null) =>
    run(
      feature.mutateAsync({ courseId: course._id, data: { featuredCouponId } }),
    );
  const applicable = coupons.filter(
    (c) =>
      !c.applicableProducts.length || c.applicableProducts.includes(course._id),
  );
  const matches = coupons.filter(
    (c) =>
      !applicable.includes(c) && c.code.includes(search.trim().toUpperCase()),
  );

  if (isLoading) return <p role="status">Loading coupons…</p>;
  if (isError) return <p role="alert">Could not load coupons.</p>;
  return (
    <section className="space-y-5 rounded-lg border bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grow text-sm font-semibold">
          Attach existing
          <Input
            placeholder="Search by code"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button onClick={form.handleCreate}>Create for this course</Button>
      </div>
      {search.trim() && (
        <ul className="space-y-2">
          {!matches.length && <li>No matching unattached coupons.</li>}
          {matches.map((c) => (
            <li key={c._id} className="flex items-center justify-between">
              {c.code} · {couponDiscountLabel(c)}
              <Button
                disabled={pending}
                onClick={() =>
                  run(link.mutateAsync({ action: "attach", couponId: c._id }))
                }
              >
                Attach
              </Button>
            </li>
          ))}
        </ul>
      )}
      {course.featuredCouponId &&
        !applicable.some((c) => c._id === course.featuredCouponId) && (
          <Button disabled={pending} onClick={() => setFeatured(null)}>
            Remove featured
          </Button>
        )}
      {!applicable.length && <p>No coupons apply to this course yet.</p>}
      {applicable.map((c) => {
        const global = !c.applicableProducts.length;
        const last =
          !global && c.applicableProducts.every((id) => id === course._id);
        const featured = course.featuredCouponId === c._id;
        const status = statusOf(c, course.price ?? 0);
        return (
          <article
            key={c._id}
            aria-label={c.code}
            className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{c.code}</strong> {couponDiscountLabel(c)}
                {global && <Badge variant="secondary">All products</Badge>}
                {featured && <Badge>Featured</Badge>}
              </div>
              <p className="text-sm text-gray-600">
                {status} · Expires {new Date(c.expiryDate).toLocaleDateString()}{" "}
                · Uses {c.currentUsage} / {c.maxUsage ?? "Unlimited"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={pending || (!featured && status !== "Active")}
                onClick={() => setFeatured(featured ? null : c._id)}
              >
                {featured ? "Remove featured" : "Make featured"}
              </Button>
              {last ? (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={pending || !c.isActive}
                  onClick={() =>
                    run(
                      update.mutateAsync({
                        couponId: c._id,
                        updatedData: { isActive: false },
                      }),
                    )
                  }
                >
                  Deactivate coupon
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={global || pending}
                  onClick={() =>
                    run(link.mutateAsync({ action: "detach", couponId: c._id }))
                  }
                >
                  Detach
                </Button>
              )}
            </div>
          </article>
        );
      })}
      <CouponDialog {...form} />
    </section>
  );
};
