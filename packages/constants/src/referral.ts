import type { ReferralStatus } from "@tbe/types";

export const REFERRAL_CODE_PREFIX = "TBE-";
/** Unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I). */
export const REFERRAL_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const REFERRAL_CODE_SUFFIX_LENGTH = 4;
export const REFERRAL_CODE_REGEX = /^TBE-[A-HJ-NP-Z2-9]{4,8}$/;

export const REFERRAL_STATUSES = [
  "JOINED",
  "SUCCESSFUL",
] as const satisfies readonly ReferralStatus[];

/** Pre-login ?ref= persistence window on Platform (30 days). */
export const REFERRAL_ATTRIBUTION_TTL_DAYS = 30;
export const REFERRAL_ATTRIBUTION_STORAGE_KEY = "tbe_referral_attribution";
