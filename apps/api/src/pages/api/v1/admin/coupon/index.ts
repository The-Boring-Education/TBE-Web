import { couponDiscountError, couponDiscountFields } from "@tbe/constants";
import type { CouponDiscount } from "@tbe/types";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { createCouponFromDB, getAllCouponsFromDB } from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { captureAPIError } from "@/lib/utils/sentry";
import { withAdminHandler } from "@/middleware/withAdminHandler";

interface CreateCouponRequest extends CouponDiscount {
  code: string;
  description: string;
  isActive?: boolean;
  expiryDate: string;
  maxUsage?: number;
  minimumAmount?: number;
  applicableProducts?: string[];
  showOnPricingBanner?: boolean;
}

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const { method } = req;

  switch (method) {
    case "GET":
      return handleGetAllCoupons(res);

    case "POST":
      return handleCreateCoupon(req, res);

    default:
      return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
        sendAPIResponse({
          status: apiStatusCodes.BAD_REQUEST,
          message: `Method ${method} not allowed`,
        }),
      );
  }
};

// GET - Get all coupons (admin only)
const handleGetAllCoupons = async (res: NextApiResponse) => {
  try {
    const { data: coupons, error } = await getAllCouponsFromDB();

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: apiStatusCodes.BAD_REQUEST,
          message: error,
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: apiStatusCodes.OKAY,
        message: "Coupons fetched successfully",
        data: coupons,
      }),
    );
  } catch (error) {
    logger.error("Error fetching coupons", {
      error: error instanceof Error ? error.message : String(error),
    });
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: apiStatusCodes.BAD_REQUEST,
        message: "Internal server error while fetching coupons",
      }),
    );
  }
};

// POST - Create new coupon (admin only)
const handleCreateCoupon = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  try {
    const {
      code,
      description,
      isActive = true,
      expiryDate,
      maxUsage,
      minimumAmount = 0,
      applicableProducts = [],
      showOnPricingBanner = false,
    }: CreateCouponRequest = req.body ?? {};

    // Basic validation
    const validationError =
      !code || !description || !expiryDate
        ? "Code, description and expiryDate are required"
        : couponDiscountError(req.body);
    if (validationError) {
      captureAPIError(
        new Error(validationError),
        "/admin/coupon",
        "POST",
        apiStatusCodes.BAD_REQUEST,
      );
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: apiStatusCodes.BAD_REQUEST,
          message: validationError,
        }),
      );
    }

    // Validate expiry date
    const expiryDateObj = new Date(expiryDate);
    if (expiryDateObj <= new Date()) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: apiStatusCodes.BAD_REQUEST,
          message: "Expiry date must be in the future",
        }),
      );
    }

    // For now, set createdBy to a placeholder admin user ID
    // In a real scenario, you'd extract this from the authenticated user
    const createdBy =
      (req.headers["x-admin-user-id"] as string) || "000000000000000000000000";

    const couponData = {
      code: code.trim().toUpperCase(),
      ...couponDiscountFields(req.body),
      description: description.trim(),
      isActive,
      expiryDate: expiryDateObj,
      maxUsage,
      minimumAmount,
      applicableProducts,
      showOnPricingBanner,
      createdBy,
    };

    const { data: newCoupon, error } = await createCouponFromDB(couponData);

    if (error) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: apiStatusCodes.BAD_REQUEST,
          message: error,
        }),
      );
    }

    return res.status(apiStatusCodes.RESOURCE_CREATED).json(
      sendAPIResponse({
        status: apiStatusCodes.RESOURCE_CREATED,
        message: "Coupon created successfully",
        data: newCoupon,
      }),
    );
  } catch (error) {
    logger.error("Error creating coupon", {
      error: error instanceof Error ? error.message : String(error),
    });
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: apiStatusCodes.INTERNAL_SERVER_ERROR,
        message: "Internal server error while creating coupon",
      }),
    );
  }
};

export default withAdminHandler(handler);
