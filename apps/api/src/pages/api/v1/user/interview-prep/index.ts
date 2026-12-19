import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  awardPoints,
  awardSheetCompletion,
  getAllEnrolledSheetsFromDB,
  markQuestionCompletedByUser,
  mergeGamificationSummaries,
} from "@/lib/database";
import type {
  GetAllQuestionsRequestProps,
  MarkQuestionCompletedRequestProps,
} from "@/lib/interfaces";
import { notifySheetQuestionToggled } from "@/lib/services/learnerEmails";
import { sendAPIResponse } from "@/lib/utils";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const { method } = req;

    switch (method) {
      case "PATCH":
        return withUserAuth(
          async (req, res) => handleMarkQuestionCompleted(req, res),
          { ownerRequired: true },
        )(req, res);
      case "GET":
        return withUserAuth(
          async (req, res) => handleGetAllQuestions(req, res),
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

const handleMarkQuestionCompleted = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const { userId, sheetId, questionId, isCompleted } =
    req.body as MarkQuestionCompletedRequestProps;

  try {
    const { data, error } = await markQuestionCompletedByUser(
      userId,
      sheetId,
      questionId,
      isCompleted,
    );

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to update question status",
        }),
      );
    }

    const gamification = await awardPoints({
      isCompleted,
      userId,
      actionType: "COMPLETE_QUESTION",
      itemId: String(questionId),
    });
    const sheetGamification = await awardSheetCompletion({
      userId,
      sheetId,
      userSheet: data,
      isCompleted,
    });
    await notifySheetQuestionToggled({
      userId: String(userId),
      sheetId: String(sheetId),
      userSheet: data,
      isCompleted,
    });

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        gamification: mergeGamificationSummaries(
          gamification,
          sheetGamification,
        ),
        message: "Question status updated successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to update question status",
        error,
      }),
    );
  }
};

const handleGetAllQuestions = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const { userId } = req.query as unknown as GetAllQuestionsRequestProps;

  try {
    const { data, error } = await getAllEnrolledSheetsFromDB(userId);

    if (error || !data) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to retrieve enrolled sheets",
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Enrolled sheets retrieved successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to retrieve questions",
        error,
      }),
    );
  }
};

export default withApiHandler(handler);
