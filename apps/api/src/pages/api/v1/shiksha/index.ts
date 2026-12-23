import { isPaidCourse } from "@tbe/utils";
import type mongoose from "mongoose";
import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  addACourseToDB,
  getAllCourseFromDB,
  getAllEnrolledCoursesFromDB,
  getCourseBySlugFromDB,
} from "@/lib/database";
import type {
  AddCourseRequestPayloadProps,
  BaseShikshaCourseResponseProps,
} from "@/lib/interfaces";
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
  const slug = firstQueryValue(req.query.slug);

  switch (method) {
    case "POST":
      return handleAddACourse(req, res);
    case "GET":
      // The viewer always comes from the verified token; a `userId` query
      // parameter is ignored so nobody can read as someone else.
      return handleAllGetCourse(req, res, getOptionalUserId(req), slug);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleAddACourse = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const coursePayload = req.body as AddCourseRequestPayloadProps;
    if (
      coursePayload.featuredCouponId != null &&
      !(await resolveFeaturedCoupon(
        coursePayload.featuredCouponId,
        "",
        coursePayload.price,
      ))
    ) {
      const message =
        "A new course can only feature an active all-products coupon valid at this price";
      captureAPIError(
        new Error(message),
        "/shiksha",
        "POST",
        apiStatusCodes.BAD_REQUEST,
      );
      return res
        .status(apiStatusCodes.BAD_REQUEST)
        .json(sendAPIResponse({ status: false, message }));
    }
    const errors = normalizeLandingWrite(req.body ?? {});
    if (errors.length) {
      captureAPIError(
        new Error("Invalid landing"),
        "/api/v1/shiksha",
        "POST",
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

    const pricingError =
      courseStepsError(req.body?.chapters) ??
      courseWritePricingError(
        (coursePayload ?? {}) as unknown as Record<string, unknown>,
      );
    if (pricingError) {
      return res
        .status(apiStatusCodes.BAD_REQUEST)
        .json(sendAPIResponse({ status: false, message: pricingError }));
    }

    // Slug uniqueness must consider courses in every lifecycle status,
    // otherwise a DRAFT course's slug could be reused.
    const { error: courseAlreadyExist } = await getCourseBySlugFromDB(
      coursePayload.slug,
      { includeAllStatuses: true },
    );

    if (!courseAlreadyExist) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: "Course already exists",
        }),
      );
    }

    const { data, error } = await addACourseToDB(coursePayload);

    if (error)
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Course not added",
          error,
        }),
      );

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Course added successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while adding course",
        error,
      }),
    );
  }
};

const handleAllGetCourse = async (
  req: NextApiRequest,
  res: NextApiResponse,
  userId: string | null,
  slug?: string,
) => {
  try {
    // Admin-authenticated reads see courses in every lifecycle status;
    // everyone else only sees PUBLISHED courses.
    const isAdmin = await isAdminRequest(req);
    const readOptions = { includeAllStatuses: isAdmin };

    // A single course can carry step content, so it goes through Course Access.
    if (slug) {
      const previewToken = firstQueryValue(req.headers["x-course-preview"]);
      if (previewToken !== undefined)
        res.setHeader("Cache-Control", "private, no-store");
      const {
        data: course,
        error,
        notFound,
      } = await loadCourseForViewer({
        slug,
        viewer: { userId, isAdmin, previewToken },
      });

      if (error || !course) {
        return res
          .status(
            notFound
              ? apiStatusCodes.NOT_FOUND
              : apiStatusCodes.INTERNAL_SERVER_ERROR,
          )
          .json(
            sendAPIResponse({
              status: false,
              message: notFound ? "Course not found" : "Failed to fetch course",
              error,
            }),
          );
      }

      return res.status(apiStatusCodes.OKAY).json(
        sendAPIResponse({
          status: true,
          data: course,
        }),
      );
    }

    // No slug? Return all courses (existing logic)
    let allCoursesResponse: BaseShikshaCourseResponseProps[] = [];

    // Fetch all courses
    const { data: allCourses, error: allCoursesError } =
      await getAllCourseFromDB(readOptions);

    if (allCoursesError || !allCourses) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while fetching courses",
          error: allCoursesError,
        }),
      );
    }

    // Create a map of all courses by their ID
    const courseMap = new Map<string, BaseShikshaCourseResponseProps>(
      allCourses.map((course: BaseShikshaCourseResponseProps) => {
        const courseDoc = course as mongoose.Document &
          BaseShikshaCourseResponseProps;
        const courseObj =
          courseDoc.toObject() as BaseShikshaCourseResponseProps;
        const isPaid = isPaidCourse(courseObj);
        return [
          courseDoc._id.toString(),
          { ...courseObj, isPaid, isPremium: isPaid },
        ];
      }),
    );

    // If the user is logged in, fetch enrolled courses and mark them in the map
    if (userId) {
      const { data: enrolledCourses, error: enrolledCoursesError } =
        await getAllEnrolledCoursesFromDB(userId);

      if (enrolledCoursesError) {
        return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
          sendAPIResponse({
            status: false,
            message: "Failed while fetching enrolled courses",
            error: enrolledCoursesError,
          }),
        );
      }

      // Update the map to mark enrolled courses
      enrolledCourses.forEach(
        (enrolledCourse: BaseShikshaCourseResponseProps) => {
          const courseId = enrolledCourse._id.toString();
          if (courseMap.has(courseId)) {
            courseMap.set(courseId, {
              ...courseMap.get(courseId),
              isEnrolled: true,
              _id: courseId,
            });
          }
        },
      );
    }

    // Convert the map back to an array to prepare the final response
    allCoursesResponse = Array.from(courseMap.values());

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: allCoursesResponse,
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Unexpected error while fetching courses",
        error,
      }),
    );
  }
};

export default withApiHandler(handler, { admin: { methods: ["POST"] } });
