import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { runLearnerEmailJob } from "@/lib/services/learnerEmails";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import {
  learnerEmailRunSchema,
  learnerEmailRunValidationMessage,
} from "@/lib/validation/learnerEmailRun";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/learner-emails/run";

/**
 * POST /api/v1/learner-emails/run  { job, cursor?, dryRun?, maxSends? }
 *
 * One resumable batch of a Scheduled Run job, called in a loop by the GitHub Actions
 * workflows until `done`. Admin JWT or x-admin-secret only.
 */
const handleRun = async (req: NextApiRequest, res: NextApiResponse) => {
  const parsed = learnerEmailRunSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: learnerEmailRunValidationMessage(parsed.error),
      }),
    );
  }

  try {
    const data = await runLearnerEmailJob(parsed.data);
    return res
      .status(apiStatusCodes.OKAY)
      .json(sendAPIResponse({ status: true, data }));
  } catch (error) {
    captureAPIError(
      error instanceof Error ? error : new Error(String(error)),
      ENDPOINT,
      "POST",
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      parsed.data,
    );
    return res.status(apiStatusCodes.INTERNAL_SERVER_ERROR).json(
      sendAPIResponse({
        status: false,
        message: "Learner email run failed",
      }),
    );
  }
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "POST":
      return handleRun(req, res);
    default:
      return res
        .status(apiStatusCodes.METHOD_NOT_ALLOWED)
        .json(
          sendAPIResponse({ status: false, message: "Method not allowed" }),
        );
  }
};

export default withApiHandler(handler, { admin: { allowSecret: true } });
