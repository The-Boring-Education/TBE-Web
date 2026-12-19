import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  awardPoints,
  dsaQuestionExistsInDB,
  getDsaYatraProgressFromDB,
  mergeDsaYatraProgressInDB,
  patchDsaYatraQuestionCompletionInDB,
} from "@/lib/database";
import type {
  DsaYatraProgressResponseProps,
  GetDsaYatraProgressQueryProps,
  PatchDsaYatraQuestionCompletionProps,
  PutDsaYatraProgressMergeProps,
} from "@/lib/interfaces";
import { sendAPIResponse } from "@/lib/utils";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId, verifyOwnership } from "@/middleware/userAuth";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const authenticatedUserId = getAuthenticatedUserId(req, res);
    if (!authenticatedUserId) return;

    const { method } = req;

    switch (method) {
      case "GET":
        return withUserAuth(
          async (req, res) => handleGetProgress(req, res, authenticatedUserId),
          {
            ownerRequired: true,
          },
        )(req, res);
      case "PATCH":
        return withUserAuth(
          async (req, res) =>
            handlePatchQuestion(req, res, authenticatedUserId),
          {
            ownerRequired: true,
          },
        )(req, res);
      case "PUT":
        return withUserAuth(
          async (req, res) =>
            handleMergeProgress(req, res, authenticatedUserId),
          {
            ownerRequired: true,
          },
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
        message: "Something went wrong",
        error,
      }),
    );
  }
};

const handleGetProgress = async (
  req: NextApiRequest,
  res: NextApiResponse,
  authenticatedUserId: string,
) => {
  const { userId } = req.query as unknown as GetDsaYatraProgressQueryProps;

  if (!userId) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId is required",
      }),
    );
  }

  if (!verifyOwnership(authenticatedUserId, userId, res)) return;

  try {
    const { data, error } = await getDsaYatraProgressFromDB(userId);

    if (error) {
      const notFound = error === "User not found";
      return res
        .status(
          notFound
            ? apiStatusCodes.NOT_FOUND
            : apiStatusCodes.INTERNAL_SERVER_ERROR,
        )
        .json(
          sendAPIResponse({
            status: false,
            message:
              typeof error === "string" ? error : "Failed to load progress",
          }),
        );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "DSA Yatra progress loaded",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to load progress",
        error,
      }),
    );
  }
};

const handlePatchQuestion = async (
  req: NextApiRequest,
  res: NextApiResponse,
  authenticatedUserId: string,
) => {
  const { userId, questionId, isCompleted } =
    req.body as PatchDsaYatraQuestionCompletionProps;

  if (!userId || questionId === undefined || questionId === null) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId and questionId are required",
      }),
    );
  }

  if (!verifyOwnership(authenticatedUserId, userId, res)) return;

  if (typeof isCompleted !== "boolean") {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "isCompleted must be a boolean",
      }),
    );
  }

  // Only real questions can be marked done; un-marking stays open so old ids can be cleared.
  if (isCompleted && !(await dsaQuestionExistsInDB(String(questionId)))) {
    return res.status(apiStatusCodes.NOT_FOUND).json(
      sendAPIResponse({
        status: false,
        message: "DSA question not found",
      }),
    );
  }

  try {
    const beforeResult = await getDsaYatraProgressFromDB(userId);
    if (beforeResult.error || !beforeResult.data) {
      return res.status(apiStatusCodes.NOT_FOUND).json(
        sendAPIResponse({
          status: false,
          message: "User not found",
        }),
      );
    }
    const before = beforeResult.data as DsaYatraProgressResponseProps;
    const qid = String(questionId);
    const hadBefore = before.completedQuestionIds.some(
      (id: string) => String(id) === qid,
    );

    const { data, error } = await patchDsaYatraQuestionCompletionInDB(
      userId,
      questionId,
      isCompleted,
    );

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to update question progress",
        }),
      );
    }

    const progressChanged = hadBefore !== isCompleted;
    let gamification;
    if (progressChanged) {
      gamification = await awardPoints({
        isCompleted,
        userId,
        actionType: "COMPLETE_QUESTION",
        itemId: qid,
      });
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        gamification,
        message: "Question progress updated",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to update question progress",
        error,
      }),
    );
  }
};

const handleMergeProgress = async (
  req: NextApiRequest,
  res: NextApiResponse,
  authenticatedUserId: string,
) => {
  const { userId, addCompletedQuestionIds, todayStats } =
    req.body as PutDsaYatraProgressMergeProps;

  if (!userId || !Array.isArray(addCompletedQuestionIds)) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId and addCompletedQuestionIds (array) are required",
      }),
    );
  }

  if (!verifyOwnership(authenticatedUserId, userId, res)) return;

  try {
    const { data, error } = await mergeDsaYatraProgressInDB(
      userId,
      addCompletedQuestionIds.map((id) => String(id)),
      todayStats,
    );

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to merge progress",
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Progress merged",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to merge progress",
        error,
      }),
    );
  }
};

export default withApiHandler(handler);
