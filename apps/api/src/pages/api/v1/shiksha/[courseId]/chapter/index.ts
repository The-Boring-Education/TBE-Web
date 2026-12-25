import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  addChapterToCourseInDB,
  DUPLICATE_CHAPTER_KEY_ERROR,
  INVALID_CHAPTER_KEY_ERROR,
} from "@/lib/database";
import type { AddChapterToCourseRequestProps } from "@/lib/interfaces";
import { sendAPIResponse } from "@/lib/utils";
import {
  describeStepContentError,
  projectFieldsError,
  stepContentError,
  stepDurationError,
} from "@/lib/validation/shiksha";
import { withApiHandler } from "@/middleware/requestLogger";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const { method, query } = req;
  const { courseId } = query as { courseId: string };

  switch (method) {
    case "POST":
      return handleAddChapter(req, res, courseId);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleAddChapter = async (
  req: NextApiRequest,
  res: NextApiResponse,
  courseId: string,
) => {
  const chapterData = req.body as AddChapterToCourseRequestProps;

  const durationError =
    stepDurationError(chapterData?.durationMinutes) ??
    projectFieldsError(chapterData ?? {});
  if (durationError) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: durationError }));
  }

  const contentError = stepContentError(
    chapterData?.content,
    chapterData?.contentFormat,
  );
  if (contentError) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: describeStepContentError(contentError),
        error: contentError,
      }),
    );
  }

  try {
    const { data, error } = await addChapterToCourseInDB(courseId, chapterData);

    if (error) {
      const isRejectedKey =
        error === INVALID_CHAPTER_KEY_ERROR ||
        error === DUPLICATE_CHAPTER_KEY_ERROR;

      return res
        .status(
          isRejectedKey
            ? apiStatusCodes.BAD_REQUEST
            : apiStatusCodes.INTERNAL_SERVER_ERROR,
        )
        .json(
          sendAPIResponse({
            status: false,
            error,
            message: isRejectedKey
              ? error
              : "Failed while adding chapter to course",
          }),
        );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Chapter added to course successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while adding chapter to course",
      }),
    );
  }
};

export default withApiHandler(handler, { admin: { methods: ["POST"] } });
