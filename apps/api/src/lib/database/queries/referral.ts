import type {
  MyReferralEntry,
  MyReferralsSummary,
  ReferralValidationFailureReason,
  ValidateReferralResponse,
} from "@tbe/types";
import {
  maskRefereeName,
  normalizeReferralCode,
  normalizeReferralEmail,
} from "@tbe/utils";
import mongoose, { isValidObjectId } from "mongoose";

import { POINTS_RULES } from "@/lib/constants";
import type { ReferralModel, TBEAppType } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";
import { generateReferralCode } from "@/lib/utils/referralCode";

import Referral from "../models/Referral";
import User from "../models/User";
import { recordPointEvent } from "./pointLedger";
import { getSiteSettingValueFromDB } from "./siteSetting";

type ReferralQueryResult<T> = { data?: T; error?: string };

const DUPLICATE_KEY_ERROR = 11000;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR;

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Whether the `referralSystem` Site Setting is on. */
export const isReferralSystemEnabledInDB = async (): Promise<
  ReferralQueryResult<boolean>
> => getSiteSettingValueFromDB("referralSystem");

/** A `TBE-XXXX` code no learner holds yet. */
export const generateUniqueReferralCode = async (
  maxAttempts = 8,
): Promise<ReferralQueryResult<string>> => {
  try {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const candidate = generateReferralCode();
      const taken = await User.exists({ referralCode: { $eq: candidate } });
      if (!taken) return { data: candidate };
    }
    logger.error("DB: generateUniqueReferralCode ran out of attempts", {
      maxAttempts,
    });
    return { error: "Could not generate a unique referral code" };
  } catch (error) {
    logger.error("DB: generateUniqueReferralCode failed", {
      error: errorMessage(error),
    });
    return { error: "Could not generate a unique referral code" };
  }
};

/** The learner's Referral Code, or null when they don't have one yet. Never creates one. */
export const getUserReferralCodeFromDB = async (
  userId: string,
): Promise<ReferralQueryResult<string | null>> => {
  if (!isValidObjectId(userId)) return { error: "Invalid userId" };
  try {
    const user = await User.findById(userId).select({ referralCode: 1 }).lean();
    if (!user) return { error: "User not found" };
    return { data: user.referralCode || null };
  } catch (error) {
    logger.error("DB: getUserReferralCodeFromDB failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to load referral code" };
  }
};

/**
 * Returns the learner's Referral Code, assigning one the first time. Safe to call
 * concurrently: only a learner without a code gets one, and a collision retries.
 */
export const ensureUserReferralCode = async (
  userId: string,
  maxAttempts = 8,
): Promise<ReferralQueryResult<string>> => {
  const existing = await getUserReferralCodeFromDB(userId);
  if (existing.error !== undefined) return { error: existing.error };
  if (existing.data) return { data: existing.data };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = await generateUniqueReferralCode();
    if (candidate.error !== undefined || !candidate.data) {
      return { error: candidate.error ?? "Could not generate referral code" };
    }

    try {
      const updated = await User.findOneAndUpdate(
        {
          _id: userId,
          $or: [
            { referralCode: { $exists: false } },
            { referralCode: null },
            { referralCode: "" },
          ],
        },
        { $set: { referralCode: candidate.data } },
        { new: true },
      )
        .select({ referralCode: 1 })
        .lean();
      if (updated?.referralCode) return { data: updated.referralCode };

      // Another request assigned a code between our read and write.
      const current = await getUserReferralCodeFromDB(userId);
      if (current.data) return { data: current.data };
      return { error: current.error ?? "Could not assign referral code" };
    } catch (error) {
      if (isDuplicateKeyError(error)) continue;
      logger.error("DB: ensureUserReferralCode failed", {
        userId,
        error: errorMessage(error),
      });
      return { error: "Could not assign referral code" };
    }
  }

  logger.error("DB: ensureUserReferralCode ran out of attempts", { userId });
  return { error: "Could not assign referral code" };
};

/**
 * Whether `code` can be applied by this learner. Never returns the referrer's
 * email or id — only their first name when the code is valid.
 */
export const validateReferralCodeForUser = async ({
  code,
  userId,
  email,
}: {
  code: unknown;
  userId: string;
  email?: string;
}): Promise<ReferralQueryResult<ValidateReferralResponse>> => {
  const enabled = await isReferralSystemEnabledInDB();
  if (enabled.error !== undefined) return { error: enabled.error };
  if (!enabled.data) return { data: { valid: false, reason: "DISABLED" } };

  const normalizedCode = normalizeReferralCode(code);
  if (!normalizedCode) {
    return { data: { valid: false, reason: "INVALID_FORMAT" } };
  }
  if (!isValidObjectId(userId)) return { error: "Invalid userId" };

  try {
    const [referrer, caller] = await Promise.all([
      User.findOne({ referralCode: { $eq: normalizedCode } })
        .select({ _id: 1, name: 1, email: 1 })
        .lean(),
      User.findById(userId).select({ email: 1, isOnboarded: 1 }).lean(),
    ]);

    if (!referrer) return { data: { valid: false, reason: "NOT_FOUND" } };
    if (!caller) return { error: "User not found" };

    const referrerEmail = normalizeReferralEmail(referrer.email ?? "");
    const callerEmails = [caller.email, email]
      .filter((value): value is string => Boolean(value))
      .map(normalizeReferralEmail);
    if (
      String(referrer._id) === String(userId) ||
      callerEmails.includes(referrerEmail)
    ) {
      return { data: { valid: false, reason: "SELF_REFERRAL" } };
    }

    if (caller.isOnboarded === true) {
      return { data: { valid: false, reason: "ALREADY_ONBOARDED" } };
    }

    const referrerFirstName = (referrer.name ?? "").trim().split(/\s+/)[0];
    return {
      data: {
        valid: true,
        ...(referrerFirstName ? { referrerFirstName } : {}),
      },
    };
  } catch (error) {
    logger.error("DB: validateReferralCodeForUser failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to validate referral code" };
  }
};

export type ReferralAttachmentResolution =
  | { attached: false; disabled: true }
  | { attached: true; referrerId: string; referralCode: string }
  | {
      attached: false;
      rejection: {
        reason: ReferralValidationFailureReason;
        message: string;
      };
    };

const ATTACHMENT_ERROR_MESSAGES: Record<
  Exclude<ReferralValidationFailureReason, "DISABLED">,
  string
> = {
  INVALID_FORMAT: "Invalid referral code format.",
  NOT_FOUND: "Referral code not found.",
  SELF_REFERRAL: "You cannot apply your own referral code.",
  ALREADY_ONBOARDED: "Referral attribution is locked after onboarding.",
};

/**
 * Resolves a non-empty referralCode submitted during onboarding.
 * When `referralSystem` is off, resolves cleanly as disabled so onboarding never blocks.
 */
export const resolveReferralAttachmentForUser = async ({
  code,
  userId,
  email,
  alreadyOnboarded,
}: {
  code: unknown;
  userId: string;
  email?: string;
  alreadyOnboarded?: boolean;
}): Promise<ReferralQueryResult<ReferralAttachmentResolution>> => {
  const enabled = await isReferralSystemEnabledInDB();
  if (enabled.error !== undefined) return { error: enabled.error };
  if (!enabled.data) return { data: { attached: false, disabled: true } };

  if (alreadyOnboarded) {
    return {
      data: {
        attached: false,
        rejection: {
          reason: "ALREADY_ONBOARDED",
          message: ATTACHMENT_ERROR_MESSAGES.ALREADY_ONBOARDED,
        },
      },
    };
  }

  const normalizedCode = normalizeReferralCode(code);
  if (!normalizedCode) {
    return {
      data: {
        attached: false,
        rejection: {
          reason: "INVALID_FORMAT",
          message: ATTACHMENT_ERROR_MESSAGES.INVALID_FORMAT,
        },
      },
    };
  }
  if (!isValidObjectId(userId)) return { error: "Invalid userId" };

  try {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const [referrer, caller] = await Promise.all([
      User.findOne({ referralCode: { $eq: normalizedCode } })
        .select({ _id: 1, email: 1 })
        .lean(),
      User.findById(userObjectId).select({ email: 1, isOnboarded: 1 }).lean(),
    ]);

    if (!referrer) {
      return {
        data: {
          attached: false,
          rejection: {
            reason: "NOT_FOUND",
            message: ATTACHMENT_ERROR_MESSAGES.NOT_FOUND,
          },
        },
      };
    }
    if (!caller) return { error: "User not found" };

    const referrerEmail = normalizeReferralEmail(referrer.email ?? "");
    const callerEmails = [caller.email, email]
      .filter((value): value is string => Boolean(value))
      .map(normalizeReferralEmail);
    if (
      String(referrer._id) === String(userId) ||
      (Boolean(referrerEmail) && callerEmails.includes(referrerEmail))
    ) {
      return {
        data: {
          attached: false,
          rejection: {
            reason: "SELF_REFERRAL",
            message: ATTACHMENT_ERROR_MESSAGES.SELF_REFERRAL,
          },
        },
      };
    }

    if (caller.isOnboarded === true) {
      return {
        data: {
          attached: false,
          rejection: {
            reason: "ALREADY_ONBOARDED",
            message: ATTACHMENT_ERROR_MESSAGES.ALREADY_ONBOARDED,
          },
        },
      };
    }

    return {
      data: {
        attached: true,
        referrerId: String(referrer._id),
        referralCode: normalizedCode,
      },
    };
  } catch (error) {
    logger.error("DB: resolveReferralAttachmentForUser failed", {
      userId,
      error: errorMessage(error),
    });
    return { error: "Failed to validate referral attribution" };
  }
};

/** Creates a stage-1 JOINED referral row; duplicate refereeId (E11000) is idempotent. */
export const createJoinedReferralInDB = async ({
  referrerId,
  refereeId,
  referralCode,
  now = new Date(),
}: {
  referrerId: string;
  refereeId: string;
  referralCode: string;
  now?: Date;
}): Promise<ReferralQueryResult<ReferralModel>> => {
  if (!isValidObjectId(referrerId) || !isValidObjectId(refereeId)) {
    return { error: "Invalid referrer or referee userId" };
  }

  const referrerObjectId = new mongoose.Types.ObjectId(referrerId);
  const refereeObjectId = new mongoose.Types.ObjectId(refereeId);

  try {
    const doc = await Referral.create({
      referrerId: referrerObjectId,
      refereeId: refereeObjectId,
      referralCode,
      status: "JOINED",
      app: "platform",
      joinedAt: now,
      rewardPoints: 0,
    });
    return { data: doc.toObject() };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const existing = await Referral.findOne({
        refereeId: { $eq: refereeObjectId },
      }).lean();
      if (existing) return { data: existing };
    }
    logger.error("DB: createJoinedReferralInDB failed", {
      referrerId,
      refereeId,
      error: errorMessage(error),
    });
    return { error: "Failed to record referral attribution" };
  }
};

/**
 * Atomically promotes a referred learner's JOINED row to SUCCESSFUL on their
 * first qualifying Learning Action and credits the referrer with REFER Lifetime
 * Points (leaving PeriodScore untouched).
 */
export const promoteReferralOnLearningAction = async ({
  refereeId,
  app = "PLATFORM",
  now = new Date(),
}: {
  refereeId: string;
  app?: TBEAppType;
  now?: Date;
}): Promise<ReferralModel | null> => {
  if (!isValidObjectId(refereeId)) return null;

  const enabled = await isReferralSystemEnabledInDB();
  if (enabled.error !== undefined || !enabled.data) return null;

  const refereeObjectId = new mongoose.Types.ObjectId(refereeId);
  const rewardPoints = POINTS_RULES.REFER;

  const claimed = await Referral.findOneAndUpdate(
    { refereeId: { $eq: refereeObjectId }, status: { $eq: "JOINED" } },
    {
      $set: {
        status: "SUCCESSFUL",
        successfulAt: now,
        rewardPoints,
        rewardedAt: now,
      },
    },
    { new: true },
  ).lean();

  if (!claimed) return null;

  try {
    await recordPointEvent({
      userId: String(claimed.referrerId),
      actionType: "REFER",
      itemId: String(claimed.refereeId),
      app,
      now,
    });
    return claimed;
  } catch (error) {
    // Revert the atomic claim if crediting REFER points fails so retry remains possible.
    await Referral.updateOne(
      { _id: claimed._id, status: { $eq: "SUCCESSFUL" } },
      {
        $set: { status: "JOINED", rewardPoints: 0 },
        $unset: { successfulAt: "", rewardedAt: "" },
      },
    ).catch((revertError) => {
      logger.error("DB: failed to revert Referral promotion after error", {
        referralId: String(claimed._id),
        error: errorMessage(revertError),
      });
    });
    throw error;
  }
};

interface PopulatedReferee {
  _id?: unknown;
  name?: string | null;
  image?: string | null;
}

const extractPopulatedReferee = (refereeId: unknown): PopulatedReferee => {
  if (
    typeof refereeId === "object" &&
    refereeId !== null &&
    !(refereeId instanceof mongoose.Types.ObjectId)
  ) {
    return refereeId as PopulatedReferee;
  }
  return {};
};

/**
 * Loads the signed-in referrer's summary metrics and masked referee list
 * without selecting or exposing any referee PII (email, phone, internal id).
 */
export const getMyReferralsForUserFromDB = async (
  referrerId: string,
): Promise<
  ReferralQueryResult<{
    summary: MyReferralsSummary;
    referrals: MyReferralEntry[];
  }>
> => {
  if (!isValidObjectId(referrerId)) return { error: "Invalid userId" };

  try {
    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);
    const docs = await Referral.find({ referrerId: { $eq: referrerObjectId } })
      .sort({ joinedAt: -1 })
      .populate("refereeId", "name image")
      .lean();

    let totalSuccessful = 0;
    let pointsEarned = 0;

    const referrals: MyReferralEntry[] = docs.map((doc) => {
      if (doc.status === "SUCCESSFUL") {
        totalSuccessful += 1;
      }
      pointsEarned += doc.rewardPoints ?? 0;

      const referee = extractPopulatedReferee(doc.refereeId);
      const joinedAt =
        doc.joinedAt instanceof Date
          ? doc.joinedAt.toISOString()
          : new Date(doc.joinedAt).toISOString();
      const successfulAt = doc.successfulAt
        ? doc.successfulAt instanceof Date
          ? doc.successfulAt.toISOString()
          : new Date(doc.successfulAt).toISOString()
        : undefined;

      return {
        id: String(doc._id),
        refereeName: maskRefereeName(referee.name),
        ...(referee.image ? { refereeImage: referee.image } : {}),
        status: doc.status,
        joinedAt,
        ...(successfulAt ? { successfulAt } : {}),
      };
    });

    return {
      data: {
        summary: {
          totalJoined: docs.length,
          totalSuccessful,
          pointsEarned,
        },
        referrals,
      },
    };
  } catch (error) {
    logger.error("DB: getMyReferralsForUserFromDB failed", {
      referrerId,
      error: errorMessage(error),
    });
    return { error: "Failed to load referrals" };
  }
};
