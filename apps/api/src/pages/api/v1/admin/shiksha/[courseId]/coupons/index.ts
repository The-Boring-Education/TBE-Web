import type { NextApiRequest, NextApiResponse } from "next";

import { changeCourseCouponFromDB } from "@/lib/database";
import { sendCouponResult } from "@/lib/services/shiksha/courseCouponResponse";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withAdminHandler } from "@/middleware/withAdminHandler";

const handlePostCoupon = async (req: NextApiRequest, res: NextApiResponse) => {
  const courseId = firstQueryValue(req.query.courseId) ?? "";
  const couponId =
    typeof req.body?.couponId === "string" ? req.body.couponId : "";
  return sendCouponResult(
    req,
    res,
    await changeCourseCouponFromDB(courseId, couponId, "attach"),
  );
};

const handler = (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "POST":
      return handlePostCoupon(req, res);
    default:
      return sendCouponResult(req, res);
  }
};

export default withAdminHandler(handler);
