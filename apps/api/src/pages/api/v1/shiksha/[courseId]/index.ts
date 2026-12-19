import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  deleteACourseFromDBById,
  getACourseFromDBById,
  updateACourseInDB,
} from "@/lib/database";
import type { AddCourseRequestPayloadProps } from "@/lib/interfaces";
import { loadCourseForViewer } from "@/lib/services/shiksha/courseAccess";
import { resolveFeaturedCoupon } from "@/lib/services/shiksha/featuredCoupon";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import {
  courseStepsError,
  courseWritePricingError,
  normalizeLandingWrite,
} from "@/lib/validation/shiksha";
import { isAdminRequest } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const { method } = req;
  const courseId = firstQueryValue(req.query.courseId) ?? "";

  switch (method) {
    case "GET":
      return handleGetCourseById(req, res, courseId);
    case "PUT":
    case "PATCH":
      return handleUpdateCourse(req, res, courseId);
    case "DELETE":
      return handleDeleteCourse(req, res, courseId);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleDeleteCourse = async (
  req: NextApiRequest,
  res: NextApiResponse,
  courseId: string,
) => {
  try {
    const { error } = await deleteACourseFromDBById(courseId);

    if (error)
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while deleting course",
          error,
        }),
      );

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: null,
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while deleting course",
        error,
      }),
    );
  }
};

const handleUpdateCourse = async (
  req: NextApiRequest,
  res: NextApiResponse,
  courseId: string,
) => {
  const updatedData = (req.body ?? {}) as Partial<AddCourseRequestPayloadProps>;
  const errors = normalizeLandingWrite(req.body ?? {});
  if (errors.length) {
    captureAPIError(
      new Error("Invalid landing"),
      "/api/v1/shiksha/[courseId]",
      req.method ?? "",
      apiStatusCodes.BAD_REQUEST,
    );
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Invalid course landing",
        error: errors,
      }),
    );
  }

  const { data: existingCourse, error } = await getACourseFromDBById(
    courseId,
    undefined,
    { includeAllStatuses: true },
  );

  if (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Course not found",
        error,
      }),
    );
  }

  // Checked against the stored values, so changing only one price field can't
  // leave a crossed-out price below the price.
  const pricingError =
    courseStepsError(req.body?.chapters) ??
    courseWritePricingError(
      (updatedData ?? {}) as Record<string, unknown>,
      existingCourse,
    );
  if (pricingError) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: pricingError }));
  }

  const { featuredCouponId } = updatedData;
  if (
    featuredCouponId != null &&
    !(await resolveFeaturedCoupon(
      featuredCouponId,
      courseId,
      "price" in updatedData ? updatedData.price : existingCourse.price,
    ))
  ) {
    const message =
      "Choose an active coupon that applies to this course and price";
    captureAPIError(
      new Error(message),
      "/shiksha/[courseId]",
      req.method ?? "",
      apiStatusCodes.BAD_REQUEST,
    );
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message }));
  }

  try {
    const { data, error } = await updateACourseInDB({
      updatedData,
      courseId,
    });

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while updating course",
          error,
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while updating course",
        error,
      }),
    );
  }
};

const handleGetCourseById = async (
  req: NextApiRequest,
  res: NextApiResponse,
  courseId: string,
) => {
  try {
    // Admins can read courses in any lifecycle status; everyone else is
    // restricted to PUBLISHED, except learners already enrolled. The viewer
    // comes from the verified token, never from a `userId` query parameter.
    const previewToken = firstQueryValue(req.headers["x-course-preview"]);
    if (previewToken !== undefined)
      res.setHeader("Cache-Control", "private, no-store");
    const { data, error, notFound } = await loadCourseForViewer({
      courseId,
      viewer: {
        previewToken,
        userId: getOptionalUserId(req),
        isAdmin: await isAdminRequest(req),
      },
      allowEnrolledWhenUnpublished: true,
    });

    if (error || !data) {
      return res
        .status(
          notFound
            ? apiStatusCodes.NOT_FOUND
            : apiStatusCodes.INTERNAL_SERVER_ERROR,
        )
        .json(
          sendAPIResponse({
            status: false,
            message: error,
          }),
        );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to fetch courses with chapter status",
        error,
      }),
    );
  }
};

export default withApiHandler(handler, {
  admin: { methods: ["PUT", "PATCH", "DELETE"] },
});
