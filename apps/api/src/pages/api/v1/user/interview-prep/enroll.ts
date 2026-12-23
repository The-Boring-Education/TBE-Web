import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  enrollInASheet,
  getEnrolledSheetFromDB,
  getInterviewSheetByIDFromDB,
  getUserByIdFromDB,
} from "@/lib/database";
import type { SheetEnrollmentRequestProps } from "@/lib/interfaces";
import { sendInterviewPrepEnrollmentEmail } from "@/lib/services";
import { hasInterviewSheetAccess } from "@/lib/services/payment";
import { runAfterResponse } from "@/lib/services/runAfterResponse";
import { sendAPIResponse } from "@/lib/utils";
import { logger } from "@/lib/utils/logger";
import { withUserAuth } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    switch (req.method) {
      case "POST":
        return withUserAuth(
          async (req, res) => handleSheetEnrollment(req, res),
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
        message: `Something went wrong`,
        error,
      }),
    );
  }
};

const handleSheetEnrollment = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const { userId, sheetId } = req.body as SheetEnrollmentRequestProps;

  if (
    typeof userId !== "string" ||
    userId.trim().length === 0 ||
    typeof sheetId !== "string" ||
    sheetId.trim().length === 0
  ) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "userId and sheetId are required",
      }),
    );
  }

  try {
    const { data: alreadyExists, error: fetchEnrolledSheetError } =
      await getEnrolledSheetFromDB({ sheetId, userId });

    if (fetchEnrolledSheetError)
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while enrolling in sheet",
        }),
      );

    if (alreadyExists)
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: "Already enrolled in sheet",
        }),
      );

    // Enrollment unlocks a sheet in the apps, so premium sheets need a purchase first.
    const { data: sheet } = await getInterviewSheetByIDFromDB(sheetId);
    if (
      (sheet as { isPremium?: boolean } | undefined)?.isPremium &&
      !(await hasInterviewSheetAccess(userId, sheetId))
    ) {
      return res.status(apiStatusCodes.FORBIDDEN).json(
        sendAPIResponse({
          status: false,
          message: "Purchase this sheet to enroll",
        }),
      );
    }

    const { data, error } = await enrollInASheet({ userId, sheetId });

    if (error)
      return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
        sendAPIResponse({
          status: false,
          message: "Failed while enrolling in sheet",
        }),
      );

    // Send interview prep enrollment email (non-blocking)
    try {
      const [userResult, sheetResult] = await Promise.all([
        getUserByIdFromDB(userId),
        getInterviewSheetByIDFromDB(sheetId),
      ]);

      if (userResult.data && sheetResult.data) {
        runAfterResponse(
          sendInterviewPrepEnrollmentEmail({
            email: userResult.data.email,
            name: userResult.data.name,
            id: userId,
            sheetName: sheetResult.data.name,
            sheetDescription: sheetResult.data.description,
          }).catch((error) => {
            logger.error("Failed to send interview prep enrollment email", {
              error: error instanceof Error ? error.message : String(error),
            });
          }),
        );
      }
    } catch (error) {
      logger.error("Error fetching user/sheet data for email", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data,
        message: "Successfully enrolled in sheet",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while enrolling in sheet",
        error,
      }),
    );
  }
};

export default withApiHandler(handler);
