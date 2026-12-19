import { toSiteSettings } from "@tbe/constants";
import type { SiteSettings } from "@tbe/types";

import { envConfig } from "@/lib/constants";
import {
  claimLearnerEmailDeliveryInDB,
  findLearnerEmailDeliveryConflictInDB,
  getLearnerEmailRecipientFromDB,
  markLearnerEmailDeliveryFailedInDB,
  markLearnerEmailDeliverySentInDB,
  reclaimCompletionInDB,
  releaseLearnerEmailDeliveryInDB,
} from "@/lib/database/queries/learnerEmails";
import { getSiteSettingRecordsFromDB } from "@/lib/database/queries/siteSetting";
import type {
  LearnerEmailContext,
  LearnerEmailDefinition,
  LearnerEmailFailureReason,
  LearnerEmailOutcome,
  SendLearnerEmailInput,
  ShippedLearnerEmailKind,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";
import { captureException } from "@/lib/utils/sentry";

import { emailClient } from "../client";
import { LEARNER_EMAIL_CATALOG } from "./catalog";
import { buildLearnerEmailLinks } from "./links";
import { isLearnerEmailRecipientAllowed } from "./recipientGuard";

const DAY_MS = 24 * 60 * 60 * 1000;

const definitionOf = <K extends ShippedLearnerEmailKind>(kind: K) =>
  LEARNER_EMAIL_CATALOG[kind] as unknown as LearnerEmailDefinition<K>;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Effective Site Settings; batch callers read them once per page. Throws if unavailable. */
export const readSiteSettings = async (): Promise<SiteSettings> => {
  const { data, error } = await getSiteSettingRecordsFromDB();
  if (error !== undefined || !data) {
    throw new Error(error || "Site settings unavailable");
  }
  return toSiteSettings(
    Object.fromEntries(data.map((record) => [record.key, record.value])),
  );
};

/** Renders a kind's email with the learner's real links; never claims or sends. */
export const renderLearnerEmail = <K extends ShippedLearnerEmailKind>(
  kind: K,
  learner: { id: string; name: string },
  context: LearnerEmailContext[K],
) => {
  const definition = definitionOf(kind);
  return definition.render(
    { name: learner.name },
    context,
    buildLearnerEmailLinks(learner.id, definition.preference),
  );
};

/** Applies the Delivery Ledger failure table (00-contracts §3). */
const recordFailure = async (
  definition: LearnerEmailDefinition<ShippedLearnerEmailKind>,
  key: string,
  reason: LearnerEmailFailureReason,
  message: string,
) => {
  const keepRow = definition.cadence === "TRIGGERED" || reason === "TIMEOUT";
  const { error } = keepRow
    ? await markLearnerEmailDeliveryFailedInDB(key, { reason, message })
    : await releaseLearnerEmailDeliveryInDB(key);
  if (error) {
    logger.error("Learner email: could not record failure", {
      key,
      reason,
      error,
    });
  }
};

/**
 * Learner Email Sender: the one path every Learner Email goes through. Checks the
 * Site Setting, the learner, their Email Preference and the recipient guard, claims
 * the delivery key, then sends. Never throws.
 */
export const sendLearnerEmail = async <K extends ShippedLearnerEmailKind>(
  input: SendLearnerEmailInput<K>,
): Promise<LearnerEmailOutcome> => {
  const { kind, userId, context, retry, dryRun = false } = input;
  const now = input.now ?? new Date();
  let key = "";
  let claimed = false;

  try {
    const definition = definitionOf(kind);
    key = definition.deliveryKey(userId, context, now);

    if (!dryRun) {
      const settings = input.settings ?? (await readSiteSettings());
      if (!settings[definition.siteSetting]) {
        return { status: "SKIPPED", reason: "SWITCHED_OFF" };
      }
    }

    const { data: learner, error: learnerError } =
      await getLearnerEmailRecipientFromDB(userId);
    if (learnerError) throw new Error(learnerError);
    if (!learner?.email) return { status: "SKIPPED", reason: "NO_EMAIL" };

    if (learner.emailPreferences?.[definition.preference] === false) {
      return { status: "SKIPPED", reason: "UNSUBSCRIBED" };
    }
    if (!isLearnerEmailRecipientAllowed(learner.email)) {
      return { status: "SKIPPED", reason: "NOT_ALLOWLISTED" };
    }

    const scheduledDay = definition.scheduledDay?.(now);

    if (dryRun && !retry) {
      const { data: conflict, error } =
        await findLearnerEmailDeliveryConflictInDB({
          key,
          userId,
          scheduledDay,
        });
      if (error) throw new Error(error);
      if (conflict) return { status: "SKIPPED", reason: conflict };
    }
    if (dryRun) {
      const { subject } = renderLearnerEmail(kind, learner, context);
      return { status: "DRY_RUN", key, subject };
    }

    const { data: claim, error: claimError } = retry
      ? await reclaimCompletionInDB(key, retry, now)
      : await claimLearnerEmailDeliveryInDB({
          key,
          kind,
          userId,
          context: context as unknown as Record<string, unknown>,
          scheduledDay,
          expiresAt: definition.retentionDays
            ? new Date(now.getTime() + definition.retentionDays * DAY_MS)
            : undefined,
        });
    if (claimError) throw new Error(claimError);
    if (claim !== "CLAIMED") return { status: "SKIPPED", reason: claim! };
    claimed = true;

    const { subject, html } = renderLearnerEmail(kind, learner, context);
    const result = await emailClient.sendEmail({
      from_email: envConfig.FROM_EMAIL || "hello@theboringeducation.com",
      from_name: "TBE",
      to_email: learner.email,
      to_name: learner.name,
      subject,
      html_content: html,
    });

    if (!result.success) {
      const reason = result.timedOut ? "TIMEOUT" : "REJECTED";
      await recordFailure(
        definition as LearnerEmailDefinition<ShippedLearnerEmailKind>,
        key,
        reason,
        result.error || "Email service rejected the email",
      );
      logger.warn("Learner email failed", { kind, key, reason });
      return { status: "FAILED", key, reason };
    }

    const { error: sentError } = await markLearnerEmailDeliverySentInDB(
      key,
      now,
    );
    if (sentError) {
      logger.error("Learner email sent but not marked SENT", {
        key,
        error: sentError,
      });
    }

    if (definition.onSent) {
      try {
        await definition.onSent(userId, context, now);
      } catch (error) {
        logger.error("Learner email onSent failed", {
          kind,
          key,
          error: errorMessage(error),
        });
      }
    }

    logger.info("Learner email sent", { kind, key });
    return { status: "SENT", key };
  } catch (error) {
    logger.error("Learner email errored", {
      kind,
      key,
      userId,
      error: errorMessage(error),
    });
    captureException(
      error instanceof Error ? error : new Error(String(error)),
      {
        tags: { feature: "learner-emails", kind },
        extra: { key, userId },
      },
    );
    if (claimed) {
      try {
        await recordFailure(
          definitionOf(kind) as LearnerEmailDefinition<ShippedLearnerEmailKind>,
          key,
          "ERROR",
          errorMessage(error),
        );
      } catch (recordError) {
        logger.error("Learner email: could not record error", {
          key,
          error: errorMessage(recordError),
        });
      }
    }
    return { status: "FAILED", key, reason: "ERROR" };
  }
};
