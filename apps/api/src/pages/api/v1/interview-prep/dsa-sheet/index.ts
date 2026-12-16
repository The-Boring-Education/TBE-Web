import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import {
  addDSAQuestionToDB,
  checkPaymentStatusFromDB,
  getAllDSAQuestionsFromDB,
  getDSASheetMetadataFromDB,
  getDSATopicSummariesFromDB,
} from "@/lib/database";
import { isUserPurchasedFromPaymentCheck, sendAPIResponse } from "@/lib/utils";
import {
  parseDsaSheetCreateBody,
  parseDsaSheetGetQuery,
} from "@/lib/validation";
import { matchesAdminSecret } from "@/middleware/adminSecret";
import { withApiHandler } from "@/middleware/requestLogger";
import { getOptionalUserId } from "@/middleware/userAuth";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetQuestion(req, res);
    case "POST":
      return handleCreateQuestion(req, res);
    default:
      return res.status(apiStatusCodes.BAD_REQUEST).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

const handleCreateQuestion = async (
  req: NextApiRequest,
  res: NextApiResponse,
) => {
  const parsed = parseDsaSheetCreateBody(req.body);
  if (!parsed.ok) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: parsed.message,
      }),
    );
  }

  const { data, error } = await addDSAQuestionToDB({
    ...parsed.value,
  } as Parameters<typeof addDSAQuestionToDB>[0]);

  if (error) {
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(
        sendAPIResponse({ status: false, message: "Failed to create", error }),
      );
  }

  return res
    .status(apiStatusCodes.RESOURCE_CREATED)
    .json(
      sendAPIResponse({ status: true, data, message: "DSA question created" }),
    );
};

const handleGetQuestion = async (req: NextApiRequest, res: NextApiResponse) => {
  const parsed = parseDsaSheetGetQuery(req.query);
  if (!parsed.ok) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: parsed.message,
      }),
    );
  }

  // Paid access and progress follow the signed-in viewer; a `userId` query param is ignored.
  const viewerId = getOptionalUserId(req) ?? undefined;

  if (parsed.value.mode === "topics") {
    const { data, error } = await getDSATopicSummariesFromDB(
      viewerId,
      parsed.value.productType,
    );
    if (error)
      return res
        .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
        .json(sendAPIResponse({ status: false, error }));
    return res
      .status(apiStatusCodes.OKAY)
      .json(sendAPIResponse({ status: true, data }));
  }

  if (parsed.value.mode === "metadata") {
    const { data, error } = await getDSASheetMetadataFromDB();
    if (error)
      return res
        .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
        .json(sendAPIResponse({ status: false, error }));
    return res
      .status(apiStatusCodes.OKAY)
      .json(sendAPIResponse({ status: true, data }));
  }

  const { filters } = parsed.value;

  // Admin dashboard (tbe-admin) lists the full DSA sheet via platform API with
  // x-admin-secret — bypass freemium caps so answers and pagination match DB.
  const isAdminListRequest = matchesAdminSecret(req);

  // Check subscription status for freemium gating.
  // Pass productType so the Subscription short-circuit in
  // checkPaymentStatusFromDB runs; productId is the one-time-purchase SKU.
  const isPaidUser = isAdminListRequest
    ? true
    : viewerId
      ? isUserPurchasedFromPaymentCheck(
          await checkPaymentStatusFromDB(
            viewerId,
            "lifetime",
            filters.productType,
          ),
        )
      : false;

  const { data, error } = await getAllDSAQuestionsFromDB({
    ...(filters.domain?.length ? { domain: filters.domain } : {}),
    ...(filters.difficulty?.length ? { difficulty: filters.difficulty } : {}),
    ...(filters.companyTypes?.length
      ? { companyTypes: filters.companyTypes }
      : {}),
    ...(filters.topics?.length ? { topics: filters.topics } : {}),
    page: filters.page,
    limit: filters.limit,
    ...(viewerId ? { userId: viewerId } : {}),
    productType: filters.productType,
    ...(filters.realWorld ? { realWorld: filters.realWorld } : {}),
    isPaidUser,
  });

  if (error)
    return res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .json(sendAPIResponse({ status: false, error }));
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

// Boring Agents pushes generated questions here with x-admin-secret.
export default withApiHandler(handler, {
  admin: { methods: ["POST"], allowSecret: true },
});
