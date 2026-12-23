import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { loadCourseForViewer } from "@/lib/services/shiksha/courseAccess";
import {
  courseLearners,
  learnersCsv,
} from "@/lib/services/shiksha/courseLearners";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { withApiHandler } from "@/middleware/requestLogger";

const fail = (res: NextApiResponse, code: number, message: string) => {
  captureAPIError(new Error(message), "admin/shiksha/learners", "GET", code);
  return res.status(code).json(sendAPIResponse({ status: false, message }));
};

const handleGetLearners = async (req: NextApiRequest, res: NextApiResponse) => {
  const courseId = firstQueryValue(req.query.courseId);
  if (!courseId)
    return fail(res, apiStatusCodes.BAD_REQUEST, "Course ID required");
  const { data: course, notFound } = await loadCourseForViewer({
    courseId,
    viewer: { userId: null, isAdmin: true },
  });
  if (!course)
    return fail(
      res,
      notFound
        ? apiStatusCodes.NOT_FOUND
        : apiStatusCodes.INTERNAL_SERVER_ERROR,
      "Course unavailable",
    );
  const { learners, projects } = await courseLearners(course);
  if (!learners)
    return fail(
      res,
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      "Learners unavailable",
    );
  res.setHeader("Cache-Control", "private, no-store");
  if (firstQueryValue(req.query.format) === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="learners-${course._id}.csv"`,
    );
    return res
      .status(apiStatusCodes.OKAY)
      .send(learnersCsv(learners, projects));
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data: learners }));
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetLearners(req, res);
    default:
      return fail(
        res,
        apiStatusCodes.BAD_REQUEST,
        `Method ${req.method} Not Allowed`,
      );
  }
};

const withAdminHandler = (route: typeof handler) =>
  withApiHandler(route, { admin: {} });
export default withAdminHandler(handler);
