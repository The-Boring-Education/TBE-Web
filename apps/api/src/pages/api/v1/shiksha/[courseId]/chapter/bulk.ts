import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  addChapterToCourseInDB,
  DUPLICATE_CHAPTER_KEY_ERROR,
  INVALID_CHAPTER_KEY_ERROR,
} from "@/lib/database";
import type { AddChapterToCourseRequestProps } from "@/lib/interfaces";
import { revalidateCourse } from "@/lib/services/shiksha/revalidateCourse";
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
      return handleAddBulkChapters(req, res, courseId);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleAddBulkChapters = async (
  req: NextApiRequest,
  res: NextApiResponse,
  courseId: string,
) => {
  const { chaptersData } = req.body;

  const durationError = (
    (chaptersData ?? []) as AddChapterToCourseRequestProps[]
  )
    .map(
      (chapter) =>
        stepDurationError(chapter?.durationMinutes) ??
        projectFieldsError(chapter ?? {}),
    )
    .find(Boolean);
  if (durationError) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(sendAPIResponse({ status: false, message: durationError }));
  }

  for (const [index, chapter] of (
    (chaptersData ?? []) as AddChapterToCourseRequestProps[]
  ).entries()) {
    const contentError = stepContentError(
      chapter?.content,
      chapter?.contentFormat,
    );
    if (contentError) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Chapter ${index + 1}: ${describeStepContentError(contentError)}`,
          error: contentError,
        }),
      );
    }
  }

  try {
    let slug: string | undefined;
    for (const chapterData of chaptersData as AddChapterToCourseRequestProps[]) {
      const { data, error } = await addChapterToCourseInDB(
        courseId,
        chapterData,
        { deferRevalidation: true },
      );
      if (data) slug = data.slug;

      if (error) {
        if (slug) await revalidateCourse(slug);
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
              message: isRejectedKey
                ? error
                : "Failed while adding chapter to course",
              error,
            }),
          );
      }
    }

    if (slug) await revalidateCourse(slug);
    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        message: "All Chapters added to course successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while adding chapter to course",
        error,
      }),
    );
  }
};

export default withApiHandler(handler, { admin: { methods: ["POST"] } });
