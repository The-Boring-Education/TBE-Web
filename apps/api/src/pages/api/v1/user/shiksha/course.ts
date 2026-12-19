import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { awardPoints, updateUserCourseChapterInDB } from "@/lib/database";
import type { UpdateUserChapterInCourseRequestProps } from "@/lib/interfaces";
import { loadCourseForViewer } from "@/lib/services/shiksha/courseAccess";
import { sendAPIResponse } from "@/lib/utils";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const { method } = req;

    switch (method) {
      case "PATCH":
        return withUserAuth(
          async (req, res) => handleUpdateChapterStatus(req, res),
          { ownerRequired: true },
        )(req, res);
      default:
        return res.status(apiStatusCodes.BAD_REQUEST).json(
          sendAPIResponse({
            status: false,
            message: `Method ${req.method} Not Allowed`,
          }),
        );
    }
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: `Something went wrong`,
        error,
      }),
    );
  }
};

const handleUpdateChapterStatus = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const body = (req.body ?? {}) as UpdateUserChapterInCourseRequestProps;
  const { courseId, chapterId, isCompleted } = body;
  // withUserAuth has already refused a body `userId` that isn't the caller's
  // (admins excepted), so this is always the learner whose progress changes.
  const userId = body.userId || getOptionalUserId(req);

  if (!userId || !courseId || !chapterId) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "courseId and chapterId are required",
      }),
    );
  }

  try {
    // A learner can only complete a step they can open. Access is decided for
    // the learner, so an admin acting for them unlocks nothing.
    const { data: course, notFound } = await loadCourseForViewer({
      courseId,
      viewer: { userId, isAdmin: false },
      allowEnrolledWhenUnpublished: true,
    });

    if (!course) {
      return res
        .status(
          notFound
            ? apiStatusCodes.NOT_FOUND
            : apiStatusCodes.INTERNAL_SERVER_ERROR,
        )
        .json(
          sendAPIResponse({
            status: false,
            message: notFound
              ? "Course not found"
              : "Failed to update chapter status",
          }),
        );
    }

    const step = course.chapters?.find(
      (chapter) => String(chapter._id) === String(chapterId),
    );
    if (!step) {
      return res.status(apiStatusCodes.NOT_FOUND).json(
        sendAPIResponse({
          status: false,
          message: "Chapter not found in this course",
        }),
      );
    }

    if (course.access?.lockedStepIds.includes(String(chapterId))) {
      return res.status(apiStatusCodes.FORBIDDEN).json(
        sendAPIResponse({
          status: false,
          message:
            "This chapter is locked. Unlock the full course to continue.",
        }),
      );
    }

    const { data, error } = await updateUserCourseChapterInDB({
      userId,
      courseId,
      chapterId,
      isCompleted,
    });

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to update chapter status",
        }),
      );
    }

    const gamification = await awardPoints({
      isCompleted,
      userId,
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: String(chapterId),
    });

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        gamification,
        message: "Chapter status updated successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to update chapter status",
        error,
      }),
    );
  }
};

export default withApiHandler(handler);
