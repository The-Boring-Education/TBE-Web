import { HALL_OF_FAME_STORY_LIMIT, SUCCESS_STORY_LIMITS } from "@tbe/constants";
import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

import { apiStatusCodes } from "@/lib/constants";
import {
  countPendingSuccessStoriesInDB,
  createSuccessStoryInDB,
  getApprovedSuccessStoriesFromDB,
  getUserByIdFromDB,
} from "@/lib/database";
import { sendAPIResponse } from "@/lib/utils";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";
import { getAuthenticatedUserId } from "@/middleware/userAuth";

const ENDPOINT = "/api/v1/hall-of-fame/stories";
const { title, story, link, pendingPerLearner } = SUCCESS_STORY_LIMITS;

const isWebLink = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

const submitSchema = z.object({
  title: z
    .string({ required_error: "Add a title" })
    .trim()
    .min(title.min, `Use at least ${title.min} characters`)
    .max(title.max, `Use at most ${title.max} characters`),
  story: z
    .string({ required_error: "Tell your story" })
    .trim()
    .min(story.min, `Use at least ${story.min} characters`)
    .max(story.max, `Use at most ${story.max} characters`),
  link: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z
      .string()
      .trim()
      .max(link.max, `Use at most ${link.max} characters`)
      .refine(isWebLink, "Enter a full link, starting with https://")
      .optional(),
  ),
});

const fieldErrors = (error: z.ZodError) =>
  Object.fromEntries(
    Object.entries(error.flatten().fieldErrors).map(([field, messages]) => [
      field,
      messages?.[0] ?? "Check this field",
    ]),
  );

const serverError = (
  res: NextApiResponse,
  method: string,
  error: string,
  message: string,
) => {
  captureAPIError(
    new Error(error),
    ENDPOINT,
    method,
    apiStatusCodes.INTERNAL_SERVER_ERROR,
  );
  return res
    .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
    .json(sendAPIResponse({ status: false, message, error }));
};

/** Approved stories, newest first. The Platform page is the cache, so this isn't cached. */
const handleGetStories = async (res: NextApiResponse) => {
  res.setHeader("Cache-Control", "no-store");
  const { data, error } = await getApprovedSuccessStoriesFromDB(
    HALL_OF_FAME_STORY_LIMIT,
  );
  if (error) {
    return serverError(res, "GET", error, "Failed to fetch Success Stories");
  }
  return res
    .status(apiStatusCodes.OKAY)
    .json(sendAPIResponse({ status: true, data }));
};

/** A logged-in learner shares a story. It waits for an admin to approve it. */
const handleSubmitStory = async (req: NextApiRequest, res: NextApiResponse) => {
  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;

  const parsed = submitSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: "Please fix the highlighted fields.",
        error: fieldErrors(parsed.error),
      }),
    );
  }

  const pending = await countPendingSuccessStoriesInDB(userId);
  if (pending.error) {
    return serverError(res, "POST", pending.error, "Couldn't save your story");
  }
  if ((pending.data as number) >= pendingPerLearner) {
    return res.status(apiStatusCodes.BAD_REQUEST).json(
      sendAPIResponse({
        status: false,
        message: `You already have ${pendingPerLearner} stories waiting for review. You can share another once they're reviewed.`,
      }),
    );
  }

  const { data: user, error: userError } = await getUserByIdFromDB(userId);
  if (userError || !user) {
    return serverError(
      res,
      "POST",
      userError ?? "User not found",
      "Couldn't save your story",
    );
  }

  const created = await createSuccessStoryInDB({
    userId,
    name: user.name,
    email: user.email,
    photoUrl: user.image || null,
    title: parsed.data.title,
    story: parsed.data.story,
    link: parsed.data.link ?? null,
  });
  if (created.error) {
    return serverError(res, "POST", created.error, "Couldn't save your story");
  }
  return res.status(apiStatusCodes.RESOURCE_CREATED).json(
    sendAPIResponse({
      status: true,
      data: { id: created.data.id, status: created.data.status },
    }),
  );
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET":
      return handleGetStories(res);
    case "POST":
      return handleSubmitStory(req, res);
    default:
      return res.status(apiStatusCodes.METHOD_NOT_ALLOWED).json(
        sendAPIResponse({
          status: false,
          message: `Method ${req.method} Not Allowed`,
        }),
      );
  }
};

export default withApiHandler(handler);
