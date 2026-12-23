import type { NextApiRequest, NextApiResponse } from "next";

import { apiStatusCodes } from "@/lib/constants";
import { compileStepContent } from "@/lib/services/shiksha/stepContent";
import { sendAPIResponse } from "@/lib/utils";
import { withApiHandler } from "@/middleware/requestLogger";

/** Step content can be long, but a single step never needs more than this. */
const MAX_CONTENT_LENGTH = 200_000;

/**
 * POST { content, format } → StepCompileResult. Admin's live preview of a step,
 * compiled exactly as the learn page will receive it.
 */
const handlePostCompile = (req: NextApiRequest, res: NextApiResponse) => {
  const { content, format } = (req.body ?? {}) as {
    content?: unknown;
    format?: unknown;
  };

  if (
    typeof content !== "string" ||
    (format !== "MDX" && format !== "MARKDOWN")
  ) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: 'content must be a string and format "MDX" or "MARKDOWN"',
      }),
    );
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return res
      .status(apiStatusCodes.BAD_REQUEST)
      .json(
        sendAPIResponse({ status: false, message: "Step content is too long" }),
      );
  }

  return res
    .status(apiStatusCodes.OKAY)
    .json(
      sendAPIResponse({
        status: true,
        data: compileStepContent(content, format),
      }),
    );
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === "POST") return handlePostCompile(req, res);
  return res.status(apiStatusCodes.BAD_REQUEST).json(
    sendAPIResponse({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    }),
  );
};

export default withApiHandler(handler, { admin: {} });
