import type {
  AdminReferralEntry,
  AdminReferralFlag,
  AdminReferralsOverviewResponse,
  AdminReferralStatusFilter,
  AdminReferralUserInfo,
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

const MAX_ADMIN_REFERRAL_FLAGS = 20;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const COMMON_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
]);

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface PopulatedAdminUser {
  _id?: unknown;
  name?: string | null;
  email?: string | null;
}

const toAdminUserInfo = (value: unknown): AdminReferralUserInfo => {
  if (
    typeof value === "object" &&
    value !== null &&
    !(value instanceof mongoose.Types.ObjectId)
  ) {
    const user = value as PopulatedAdminUser;
    return {
      id: user._id ? String(user._id) : "",
      name: user.name ?? "",
      email: user.email ?? "",
    };
  }
  return {
    id: value ? String(value) : "",
    name: "",
    email: "",
  };
};

const extractEmailDomain = (email: string): string | null => {
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1) return null;
  const domain = email
    .slice(atIndex + 1)
    .trim()
    .toLowerCase();
  return domain || null;
};

const maxEventsInWindow = (
  timestampsMs: number[],
  windowMs: number,
): number => {
  if (timestampsMs.length === 0) return 0;
  const sorted = [...timestampsMs].sort((a, b) => a - b);
  let left = 0;
  let best = 0;
  for (let right = 0; right < sorted.length; right += 1) {
    while (sorted[right]! - sorted[left]! > windowMs) {
      left += 1;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
};

interface OverviewReferralLeanDoc {
  _id: unknown;
  referralCode: string;
  status: "JOINED" | "SUCCESSFUL";
  rewardPoints?: number;
  joinedAt: Date | string;
  successfulAt?: Date | string;
  referrerId: unknown;
  refereeId: unknown;
}

const computeAdminReferralFlags = (
  docs: OverviewReferralLeanDoc[],
): AdminReferralFlag[] => {
  interface ReferrerBucket {
    referrer: AdminReferralUserInfo;
    referralCode: string;
    joinedCount: number;
    successfulCount: number;
    joinedTimestamps: number[];
    domainTimestamps: Map<string, number[]>;
  }

  const byReferrer = new Map<string, ReferrerBucket>();

  for (const doc of docs) {
    const referrer = toAdminUserInfo(doc.referrerId);
    const referee = toAdminUserInfo(doc.refereeId);
    if (!referrer.id) continue;

    let bucket = byReferrer.get(referrer.id);
    if (!bucket) {
      bucket = {
        referrer,
        referralCode: doc.referralCode,
        joinedCount: 0,
        successfulCount: 0,
        joinedTimestamps: [],
        domainTimestamps: new Map(),
      };
      byReferrer.set(referrer.id, bucket);
    }

    bucket.joinedCount += 1;
    if (doc.status === "SUCCESSFUL") {
      bucket.successfulCount += 1;
    }

    const joinedMs =
      doc.joinedAt instanceof Date
        ? doc.joinedAt.getTime()
        : new Date(doc.joinedAt).getTime();
    if (!Number.isNaN(joinedMs)) {
      bucket.joinedTimestamps.push(joinedMs);
      const domain = extractEmailDomain(referee.email);
      if (domain && !COMMON_EMAIL_DOMAINS.has(domain)) {
        const list = bucket.domainTimestamps.get(domain) ?? [];
        list.push(joinedMs);
        bucket.domainTimestamps.set(domain, list);
      }
    }
  }

  const flags: AdminReferralFlag[] = [];

  for (const bucket of byReferrer.values()) {
    const base = {
      referrerId: bucket.referrer.id,
      referrerName: bucket.referrer.name,
      referrerEmail: bucket.referrer.email,
      referralCode: bucket.referralCode,
      joinedCount: bucket.joinedCount,
      successfulCount: bucket.successfulCount,
    };

    if (bucket.joinedCount >= 5 && bucket.successfulCount === 0) {
      flags.push({
        ...base,
        reason: "HIGH_UNCONVERTED_COUNT",
        detail: `${bucket.joinedCount} joined referrals with 0 conversions`,
      });
    }

    const rapidPeak = maxEventsInWindow(bucket.joinedTimestamps, ONE_HOUR_MS);
    if (rapidPeak >= 5) {
      flags.push({
        ...base,
        reason: "RAPID_JOIN_BURST",
        detail: `${rapidPeak} referrals joined within 1 hour`,
      });
    }

    for (const [domain, domainTimes] of bucket.domainTimestamps.entries()) {
      const domainPeak = maxEventsInWindow(domainTimes, ONE_DAY_MS);
      if (domainPeak >= 3) {
        flags.push({
          ...base,
          reason: "BURST_SAME_DOMAIN",
          detail: `${domainPeak} referees from @${domain} within 24 hours`,
        });
        break;
      }
    }

    if (flags.length >= MAX_ADMIN_REFERRAL_FLAGS) break;
  }

  return flags.slice(0, MAX_ADMIN_REFERRAL_FLAGS);
};

/**
 * Loads the read-only Admin Referral Overview: totals, anomaly flags (<= 20),
 * and filtered, paginated Referral rows with referrer & referee identity.
 */
export const getAdminReferralsOverviewFromDB = async ({
  page,
  limit,
  status = "ALL",
  search,
}: {
  page: number;
  limit: number;
  status?: AdminReferralStatusFilter;
  search?: string;
}): Promise<ReferralQueryResult<AdminReferralsOverviewResponse>> => {
  try {
    const [enabledResult, allDocs] = await Promise.all([
      isReferralSystemEnabledInDB(),
      Referral.find({})
        .select({
          referralCode: 1,
          status: 1,
          rewardPoints: 1,
          joinedAt: 1,
          referrerId: 1,
          refereeId: 1,
        })
        .populate("referrerId", "name email")
        .populate("refereeId", "name email")
        .lean(),
    ]);

    if (enabledResult.error !== undefined) {
      return { error: enabledResult.error };
    }

    const overviewDocs = allDocs as unknown as OverviewReferralLeanDoc[];
    const totalJoined = overviewDocs.length;
    let totalSuccessful = 0;
    let totalPointsAwarded = 0;
    for (const doc of overviewDocs) {
      if (doc.status === "SUCCESSFUL") totalSuccessful += 1;
      totalPointsAwarded += doc.rewardPoints ?? 0;
    }
    const conversionRate =
      totalJoined > 0
        ? Math.round((totalSuccessful / totalJoined) * 1000) / 10
        : 0;

    const flags = computeAdminReferralFlags(overviewDocs);

    const filter: Record<string, unknown> = {};
    if (status === "JOINED" || status === "SUCCESSFUL") {
      filter.status = { $eq: status };
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
      const escaped = escapeRegex(trimmedSearch);
      const matchingUsers = await User.find({
        $or: [
          { email: { $regex: escaped, $options: "i" } },
          { name: { $regex: escaped, $options: "i" } },
        ],
      })
        .select("_id")
        .limit(500)
        .lean();
      const matchingUserIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { referralCode: { $regex: escaped, $options: "i" } },
        { referrerId: { $in: matchingUserIds } },
        { refereeId: { $in: matchingUserIds } },
      ];
    }

    const [pagedDocs, filteredTotal] = await Promise.all([
      Referral.find(filter)
        .sort({ joinedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("referrerId", "name email")
        .populate("refereeId", "name email")
        .lean(),
      Referral.countDocuments(filter),
    ]);

    const referrals: AdminReferralEntry[] = (
      pagedDocs as unknown as OverviewReferralLeanDoc[]
    ).map((doc) => {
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
        referralCode: doc.referralCode,
        status: doc.status,
        rewardPoints: doc.rewardPoints ?? 0,
        joinedAt,
        ...(successfulAt ? { successfulAt } : {}),
        referrer: toAdminUserInfo(doc.referrerId),
        referee: toAdminUserInfo(doc.refereeId),
      };
    });

    return {
      data: {
        enabled: Boolean(enabledResult.data),
        totals: {
          totalJoined,
          totalSuccessful,
          conversionRate,
          totalPointsAwarded,
        },
        flags,
        referrals,
        pagination: {
          page,
          limit,
          total: filteredTotal,
          totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
        },
      },
    };
  } catch (error) {
    logger.error("DB: getAdminReferralsOverviewFromDB failed", {
      page,
      limit,
      status,
      error: errorMessage(error),
    });
    return { error: "Failed to load admin referrals overview" };
  }
};
