import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  deleteInterviewSheetFromDB,
  getASheetForUserFromDB,
  getInterviewSheetByIDFromDB,
  updateInterviewSheetInDB,
} from "@/lib/database";
import type { AddInterviewSheetRequestPayloadProps } from "@/lib/interfaces";
import { applyInterviewSheetPaywall } from "@/lib/services/payment";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { isAdminRequest } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const { method, query } = req;
  const sheetId = firstQueryValue(query.sheetId);

  if (!sheetId) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Sheet ID is required",
      }),
    );
  }

  switch (method) {
    case "GET":
      return handleGetSheetById(req, res, sheetId);
    case "PATCH":
      return handleUpdateSheet(req, res, sheetId);
    case "DELETE":
      return handleDeleteSheet(req, res, sheetId);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const loadSheet = async (
  viewerId: string | null,
  sheetId: string,
): Promise<{ data?: Record<string, unknown>; error?: unknown }> => {
  if (viewerId) return getASheetForUserFromDB(viewerId, sheetId);
  const { data, error } = await getInterviewSheetByIDFromDB(sheetId);
  return data
    ? { data: { ...data.toObject(), isEnrolled: false } }
    : { error: error ?? "Sheet not found" };
};

const handleGetSheetById = async (
  req: NextApiRequest,
  res: NextApiResponse,
  sheetId: string,
) => {
  try {
    const viewerId = getOptionalUserId(req);
    const { data, error } = await loadSheet(viewerId, sheetId);

    if (error || !data) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while fetching questions from the interview sheet",
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: await applyInterviewSheetPaywall(
          data,
          viewerId,
          await isAdminRequest(req),
        ),
        message: "Questions retrieved successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while fetching questions from the interview sheet",
      }),
    );
  }
};

const handleUpdateSheet = async (
  req: NextApiRequest,
  res: NextApiResponse,
  sheetId: string,
) => {
  const updatedData = req.body as Partial<AddInterviewSheetRequestPayloadProps>;

  try {
    const { data, error } = await updateInterviewSheetInDB({
      updatedData,
      sheetId,
    });

    if (error) {
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while updating sheet",
          error,
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Sheet updated successfully",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while updating sheet",
        error,
      }),
    );
  }
};

export default withApiHandler(handler, {
  admin: { methods: ["PATCH", "DELETE"] },
});

const handleDeleteSheet = async (
  req: NextApiRequest,
  res: NextApiResponse,
  sheetId: string,
) => {
  try {
    const { data, error } = await deleteInterviewSheetFromDB(sheetId);

    if (error) {
      if (error === "Interview sheet not found") {
        logger.warn("Sheet not found for deletion", { sheetId });
        return res.status(apiStatusCodes.NOT_FOUND).json(
          sendAPIResponse({
            status: false,
            message: "Interview sheet not found",
          }),
        );
      }

      logger.error("Error deleting sheet", {
        sheetId,
        error: error instanceof Error ? error.message : String(error),
      });
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed to delete interview sheet",
          error,
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        success: true,
        message: "Interview sheet deleted successfully",
        data,
      }),
    );
  } catch (error) {
    logger.error("Exception deleting sheet", {
      sheetId,
      error: error instanceof Error ? error.message : String(error),
    });
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed to delete interview sheet",
        error: String(error),
      }),
    );
  }
};
