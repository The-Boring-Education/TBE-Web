import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  addACertificateToDB,
  checkCertificateExistForAProgram,
  getRegisteredWebinarByIdFromDB,
  updateCertificateToUserShikshaCourseDoc,
  updateUserPointsInDB,
} from "@/lib/database";
import type {
  AddCertificateRequestPayloadProps,
  CertificateType,
} from "@/lib/interfaces";
import { loadCourseForViewer } from "@/lib/services/shiksha/courseAccess";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError, captureAuthError } from "@/lib/utils/sentry";
import { firstQueryValue } from "@/lib/validation/queryParams";
import { verifyAuthenticatedUser } from "@/middleware/admin";
import { withApiHandler } from "@/middleware/requestLogger";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const { method } = req;

  switch (method) {
    case "POST":
      return handleAddACertificate(req, res);
    case "GET":
      return handleGetACertificate(
        req,
        res,
        firstQueryValue(req.query.type) as CertificateType,
        firstQueryValue(req.query.userId) ?? "",
        firstQueryValue(req.query.programId) ?? "",
      );
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleAddACertificate = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  try {
    let certificatePayload = req.body as AddCertificateRequestPayloadProps;
    let linkedCertificate: string | undefined;
    if (certificatePayload?.type === "SHIKSHA") {
      const viewer = verifyAuthenticatedUser(req);
      if (!viewer) {
        captureAuthError(new Error("Authentication required"), "certificate");
        return res.status(apiStatusCodes.UNAUTHORIZED).json(
          sendAPIResponse({
            status: false,
            message: "Authentication required",
          }),
        );
      }
      const courseId = certificatePayload.programId;
      if (typeof courseId !== "string" || !courseId) {
        captureAPIError(new Error("Missing course"), "certificate", "POST");
        return res
          .status(apiStatusCodes.BAD_REQUEST)
          .json(
            sendAPIResponse({ status: false, message: "Course ID required" }),
          );
      }
      const {
        data: course,
        error,
        notFound,
      } = await loadCourseForViewer({
        courseId,
        viewer: { userId: viewer.sub, isAdmin: false },
        allowEnrolledWhenUnpublished: true,
      });
      if (error && !notFound) throw new Error(error);
      if (!course?.isEnrolled || !course.isCompleted) {
        captureAuthError(
          new Error("Course incomplete"),
          "certificate",
          viewer.sub,
        );
        return res.status(apiStatusCodes.FORBIDDEN).json(
          sendAPIResponse({
            status: false,
            message: "Complete all required steps first",
          }),
        );
      }
      linkedCertificate = course.certificateId;
      certificatePayload = {
        type: "SHIKSHA",
        userId: viewer.sub,
        userName: viewer.name || viewer.email,
        programId: course._id,
        programName: course.name ?? "",
        date: new Date().toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      };
    }

    if (certificatePayload?.type === "WEBINAR") {
      const viewer = verifyAuthenticatedUser(req);
      if (!viewer) {
        captureAuthError(new Error("Authentication required"), "certificate");
        return res.status(apiStatusCodes.UNAUTHORIZED).json(
          sendAPIResponse({
            status: false,
            message: "Authentication required",
          }),
        );
      }
      const webinarId = certificatePayload.programId;
      const { data: webinar, error } = await getRegisteredWebinarByIdFromDB(
        typeof webinarId === "string" ? webinarId : "",
        viewer.email,
      );
      if (error) throw new Error(error);
      if (!webinar) {
        captureAuthError(
          new Error("Not registered for webinar"),
          "certificate",
          viewer.sub,
        );
        return res.status(apiStatusCodes.FORBIDDEN).json(
          sendAPIResponse({
            status: false,
            message: "Register for this webinar to get its certificate",
          }),
        );
      }
      const requestedName =
        typeof certificatePayload.userName === "string"
          ? certificatePayload.userName.trim().slice(0, 100)
          : "";
      certificatePayload = {
        type: "WEBINAR",
        userId: viewer.sub,
        userName: requestedName || viewer.name || viewer.email,
        programId: webinarId,
        programName: webinar.name,
        date: new Date().toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      };
    }

    const { data: existingCertificate } =
      await checkCertificateExistForAProgram(
        certificatePayload.type,
        certificatePayload.userId,
        certificatePayload.programId,
      );

    if (existingCertificate) {
      if (certificatePayload.type === "SHIKSHA" && !linkedCertificate) {
        const linked = await updateCertificateToUserShikshaCourseDoc(
          certificatePayload.userId,
          certificatePayload.programId,
          String(existingCertificate._id),
        );
        if (linked.error) throw new Error(linked.error);
      }
      return res.status(apiStatusCodes.OKAY).json(
        sendAPIResponse({
          status: true,
          message: "Certificate already exists",
          data: existingCertificate,
        }),
      );
    }

    const {
      data: addedCertificate,
      error: certificateError,
      details,
    } = await addACertificateToDB(certificatePayload);

    if (details?.alreadyIssued && addedCertificate) {
      return res.status(apiStatusCodes.OKAY).json(
        sendAPIResponse({
          status: true,
          data: addedCertificate,
          message: "Certificate already exists",
        }),
      );
    }

    if (
      !certificateError &&
      addedCertificate &&
      certificatePayload.type === "SHIKSHA"
    ) {
      const linked = await updateCertificateToUserShikshaCourseDoc(
        certificatePayload.userId,
        certificatePayload.programId,
        addedCertificate._id.toString(),
      );
      // Course was Completed successful add Points
      await updateUserPointsInDB(
        certificatePayload.userId,
        "COMPLETE_COURSE_CERTIFICATE",
        { itemId: String(certificatePayload.programId) },
      );
      if (linked.error) throw new Error(linked.error);
    }

    if (certificateError) {
      captureAPIError(
        new Error(String(certificateError)),
        "certificate",
        "POST",
      );
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: "Failed while adding Certificate",
          error: certificateError,
        }),
      );
    }

    return res.status(apiStatusCodes.OKAY).json(
      sendAPIResponse({
        status: true,
        data: addedCertificate,
        message: "Certificate added successfully",
      }),
    );
  } catch (error) {
    captureAPIError(
      error instanceof Error ? error : new Error(String(error)),
      "certificate",
      "POST",
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while adding Certificate",
        error,
      }),
    );
  }
};

const handleGetACertificate = async (
  req: NextApiRequest,
  res: NextApiResponse,
  type: CertificateType,
  userId: string,
  programId: string,
) => {
  try {
    const missingFields = [];
    if (!userId) missingFields.push("User ID");
    if (!type) missingFields.push("Certificate type");
    if (!programId) missingFields.push("Program ID");

    if (missingFields.length > 0) {
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Missing required fields: ${missingFields.join(", ")}`,
        }),
      );
    }

    const { data: existingCertificate } =
      await checkCertificateExistForAProgram(type, userId, programId);

    if (existingCertificate) {
      return res.status(apiStatusCodes.OKAY).json(
        sendAPIResponse({
          status: true,
          data: existingCertificate,
        }),
      );
    }

    return res.status(apiStatusCodes.NOT_FOUND).json(
      sendAPIResponse({
        status: false,
        message: "Certificate not found",
      }),
    );
  } catch (error) {
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Failed while fetching Certificate",
        error,
      }),
    );
  }
};

export default withApiHandler(handler);
