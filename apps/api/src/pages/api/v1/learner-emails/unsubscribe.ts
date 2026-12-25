import type { NextApiRequest, NextApiResponse } from "next";

import {
  apiStatusCodes,
  LEARNER_EMAIL_PREFERENCE_LABELS,
  LEARNER_EMAIL_UNSUBSCRIBE_SCOPES,
} from "@/lib/constants";
import { turnOffLearnerEmailPreferenceInDB } from "@/lib/database";
import type { LearnerEmailUnsubscribeScope } from "@/lib/interfaces";
import {
  learnerEmailPlatformUrl,
  learnerEmailUnsubscribeUrl,
  verifyLearnerEmailToken,
} from "@/lib/services/learnerEmails";
import { escapeHtml } from "@/lib/services/learnerEmails/templates";
import { captureAPIError } from "@/lib/utils/sentry";
import { withApiHandler } from "@/middleware/requestLogger";

const ENDPOINT = "/api/v1/learner-emails/unsubscribe";

const page = (
  title: string,
  body: string,
  links: string[] = [],
) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:15vh auto;padding:0 16px;color:#111827;text-align:center}
p{color:#4b5563;line-height:1.5}a{color:#e11d48}</style></head>
<body><h1>${title}</h1><p>${body}</p>${links.map((link) => `<p>${link}</p>`).join("")}</body></html>`;

const isUnsubscribeScope = (
  scope: string,
): scope is LearnerEmailUnsubscribeScope =>
  (LEARNER_EMAIL_UNSUBSCRIBE_SCOPES as string[]).includes(scope);

const turnedOffText = (scope: LearnerEmailUnsubscribeScope) =>
  scope === "all"
    ? "You won't get any TBE learner emails any more: Completion Emails, Daily Nudges, Community Invites and leaderboard emails are all off."
    : `You won't get ${LEARNER_EMAIL_PREFERENCE_LABELS[scope]} any more.`;

/**
 * GET|POST /api/v1/learner-emails/unsubscribe?token=
 *
 * One-click unsubscribe from Learner Emails. No login; the signed token can only
 * turn off the one Email Preference (or "all") it was issued for.
 */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET" && req.method !== "POST") {
    res.status(apiStatusCodes.METHOD_NOT_ALLOWED).end();
    return;
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  const verified = verifyLearnerEmailToken(req.query.token);
  if (!verified || !isUnsubscribeScope(verified.scope)) {
    res
      .status(apiStatusCodes.BAD_REQUEST)
      .send(
        page(
          "Link not valid",
          "This unsubscribe link is invalid. You can change which emails you get from your TBE profile.",
        ),
      );
    return;
  }

  const { userId, scope } = verified;
  const { error } = await turnOffLearnerEmailPreferenceInDB(userId, scope);
  if (error) {
    captureAPIError(
      new Error(error),
      ENDPOINT,
      req.method,
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      { scope },
    );
    res
      .status(apiStatusCodes.INTERNAL_SERVER_ERROR)
      .send(
        page(
          "Something went wrong",
          "We couldn't update your email preferences. Please try the link again in a minute.",
        ),
      );
    return;
  }

  const links = [
    `<a href="${escapeHtml(learnerEmailPlatformUrl("/user/profile"))}">Manage email preferences</a>`,
  ];
  if (scope !== "all") {
    links.push(
      `<a href="${escapeHtml(learnerEmailUnsubscribeUrl(userId, "all"))}">Unsubscribe from all TBE learner emails</a>`,
    );
  }

  res
    .status(apiStatusCodes.OKAY)
    .send(page("You're unsubscribed", turnedOffText(scope), links));
};

export default withApiHandler(handler);
