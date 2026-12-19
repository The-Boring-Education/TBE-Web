import { isSellablePlan } from "@tbe/constants";
import { type ClientSession, Types } from "mongoose";

import { COURSE_STATUS_PUBLISHED } from "@/lib/constants";
import type { DatabaseQueryResponseType } from "@/lib/interfaces";
import { revalidateCourse } from "@/lib/services/shiksha/revalidateCourse";
import { logger } from "@/lib/utils/logger";
import { captureDatabaseError } from "@/lib/utils/sentry";

import Coupon from "../models/Coupon";
import InterviewSheet from "../models/InterviewPrep/Sheet";
import Course from "../models/Shiksha/Course";
import SubscriptionPlan from "../models/SubscriptionPlan";

export const LAST_COUPON_PRODUCT = "Deactivate or delete this coupon instead";
export const COUPON_WRITE_FAILED = "Could not update course coupons";

export async function revalidateCouponCourses(
  couponId: string,
  courseId?: string,
) {
  try {
    const slugs = await Course.distinct(
      "slug",
      courseId ? { _id: courseId } : { featuredCouponId: couponId },
    );
    await Promise.all(slugs.map(revalidateCourse));
  } catch (error) {
    logger.warn("Could not revalidate coupon courses", { couponId, error });
  }
}

export async function changeCourseCouponFromDB(
  courseId: string,
  couponId: string,
  action: "attach" | "detach",
): Promise<DatabaseQueryResponseType<{ couponId: string; courseId: string }>> {
  if (!Types.ObjectId.isValid(courseId) || !Types.ObjectId.isValid(couponId)) {
    return { error: "Valid courseId and couponId are required" };
  }
  const id = new Types.ObjectId(courseId).toHexString();
  const change = async (session: ClientSession) => {
    if (!(await Course.exists({ _id: id }).session(session)))
      return { error: "Course not found" };
    const coupon = await Coupon.findById(couponId).session(session);
    if (!coupon) return { error: "Coupon not found" };
    const products = coupon.applicableProducts;
    if (!products.length)
      return { error: "All-products coupons cannot be attached or detached" };
    if (action === "attach") {
      await Coupon.updateOne(
        { _id: couponId },
        { $addToSet: { applicableProducts: id } },
        { session },
      );
    } else {
      if (!products.includes(id))
        return { error: "Coupon is not attached to this course" };
      if (!products.some((product) => product !== id))
        return { error: LAST_COUPON_PRODUCT };
      await Coupon.updateOne(
        { _id: couponId },
        { $pull: { applicableProducts: id } },
        { session },
      );
      await Course.updateOne(
        { _id: id, featuredCouponId: couponId },
        { $set: { featuredCouponId: null } },
        { session },
      );
    }
    return { data: { courseId: id, couponId } };
  };
  try {
    let result: Awaited<ReturnType<typeof change>> = {
      error: COUPON_WRITE_FAILED,
    };
    await Course.db.transaction(async (session) => {
      result = await change(session);
    });
    if (!result.error) await revalidateCouponCourses(couponId, id);
    return result;
  } catch (error) {
    captureDatabaseError(
      error instanceof Error ? error : new Error(COUPON_WRITE_FAILED),
      action,
      "Coupon",
    );
    return { error: COUPON_WRITE_FAILED };
  }
}

export async function getMaximumCouponPriceFromDB(): Promise<
  DatabaseQueryResponseType<number>
> {
  try {
    const live = {
      $or: [{ liveOn: { $lte: new Date() } }, { liveOn: { $exists: false } }],
    };
    const [course, sheet, plans] = await Promise.all([
      Course.findOne({
        $and: [
          live,
          {
            $or: [
              { status: COURSE_STATUS_PUBLISHED },
              { status: { $exists: false } },
            ],
          },
        ],
      })
        .sort({ price: -1 })
        .select("price")
        .lean(),
      InterviewSheet.findOne({ ...live, isPremium: true })
        .sort({ price: -1 })
        .select("price")
        .lean(),
      SubscriptionPlan.find({ isActive: true })
        .select("productType isActive durationMonths accessType amountInr")
        .lean(),
    ]);
    return {
      data: Math.max(
        0,
        course?.price ?? 0,
        sheet?.price ?? 0,
        ...plans
          .filter((plan) => isSellablePlan(plan.productType, plan))
          .map((plan) => plan.amountInr),
      ),
    };
  } catch (error) {
    captureDatabaseError(
      error instanceof Error ? error : new Error("Price lookup failed"),
      "getMaximumCouponPrice",
    );
    return { error: "Could not check active product prices" };
  }
}
