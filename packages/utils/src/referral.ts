import {
  getPlatformOrigin,
  REFERRAL_ATTRIBUTION_STORAGE_KEY,
  REFERRAL_ATTRIBUTION_TTL_DAYS,
  REFERRAL_CODE_REGEX,
} from "@tbe/constants";
import type {
  ReferralValidationFailureReason,
  ValidateReferralResponse,
} from "@tbe/types";

import { sendRequest } from "./api";

/** Trims and uppercases a Referral Code; null when it isn't a valid `TBE-XXXX` code. */
export const normalizeReferralCode = (input: unknown): string | null => {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return REFERRAL_CODE_REGEX.test(code) ? code : null;
};

/** Email form used to match a self-referral. */
export const normalizeReferralEmail = (email: string): string =>
  email.trim().toLowerCase();

/** "Aarav Kumar" → "Aarav K.", "Aarav" → "Aarav", empty → "Learner". */
export const maskRefereeName = (name?: string | null): string => {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return "Learner";
  const last = words[words.length - 1] ?? "";
  if (words.length === 1) return first;
  return `${first} ${last.charAt(0).toUpperCase()}.`;
};

/** Platform link that carries the Referral Code as `?ref=`. */
export const buildReferralShareUrl = (
  code: string,
  platformUrl: string = getPlatformOrigin(),
): string => {
  const url = new URL(platformUrl);
  url.searchParams.set("ref", code);
  return url.toString();
};

export interface StoredReferralAttribution {
  code: string;
  capturedAt: number;
  expiresAt: number;
}

const REFERRAL_COOKIE_NAME = "tbe_ref";
const REFERRAL_TTL_MS = REFERRAL_ATTRIBUTION_TTL_DAYS * 24 * 60 * 60 * 1000;
const REFERRAL_COOKIE_MAX_AGE_SECONDS =
  REFERRAL_ATTRIBUTION_TTL_DAYS * 24 * 60 * 60;

const readReferralCookie = (): string | null => {
  if (typeof document === "undefined") return null;
  const pairs = document.cookie ? document.cookie.split(";") : [];
  for (const pair of pairs) {
    const [rawName, ...rest] = pair.trim().split("=");
    if (rawName === REFERRAL_COOKIE_NAME) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
};

const writeReferralCookie = (code: string | null) => {
  if (typeof document === "undefined") return;
  if (code) {
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(code)}; Max-Age=${REFERRAL_COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
  } else {
    document.cookie = `${REFERRAL_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
  }
};

/** Persists a valid Referral Code for 30 days in localStorage + cookie fallback. */
export const saveReferralAttribution = (
  rawCode: unknown,
  now: number = Date.now(),
): StoredReferralAttribution | null => {
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;

  const entry: StoredReferralAttribution = {
    code,
    capturedAt: now,
    expiresAt: now + REFERRAL_TTL_MS,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        REFERRAL_ATTRIBUTION_STORAGE_KEY,
        JSON.stringify(entry),
      );
    } catch {
      // Ignore storage errors (private mode / quota)
    }
  }
  writeReferralCookie(code);
  return entry;
};

/** Clears persisted referral attribution from localStorage and cookie. */
export const clearReferralAttribution = (): void => {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(REFERRAL_ATTRIBUTION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  writeReferralCookie(null);
};

/** Returns stored Referral Code if valid and unexpired (<= 30 days), otherwise null. */
export const getStoredReferralCode = (
  now: number = Date.now(),
): string | null => {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(REFERRAL_ATTRIBUTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredReferralAttribution>;
        const code = normalizeReferralCode(parsed.code);
        if (
          code &&
          typeof parsed.expiresAt === "number" &&
          now <= parsed.expiresAt
        ) {
          return code;
        }
        clearReferralAttribution();
        return null;
      }
    } catch {
      clearReferralAttribution();
    }
  }

  return normalizeReferralCode(readReferralCookie());
};

export const REFERRAL_VALIDATION_MESSAGES: Record<
  ReferralValidationFailureReason,
  string
> = {
  DISABLED: "Referrals are currently disabled.",
  INVALID_FORMAT: "Enter a valid referral code like TBE-7K2M.",
  NOT_FOUND: "Referral code not found.",
  SELF_REFERRAL: "You cannot apply your own referral code.",
  ALREADY_ONBOARDED: "Referral attribution is locked after onboarding.",
};

/** Calls GET /api/v1/referrals/validate?code= safely, passing Bearer token & optional baseURL. */
export const validateReferralCodeRequest = async ({
  code,
  token,
  apiBaseUrl,
}: {
  code: string;
  token?: string;
  apiBaseUrl?: string;
}): Promise<ValidateReferralResponse | null> => {
  try {
    const response = await sendRequest({
      url: `/referrals/validate?code=${encodeURIComponent(code)}`,
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      baseURL: apiBaseUrl,
    });
    const resData = (response as { data?: ValidateReferralResponse }).data;
    return resData ?? null;
  } catch {
    return null;
  }
};

export interface ReferralShareIntents {
  message: string;
  whatsappUrl: string;
  linkedInUrl: string;
  xUrl: string;
}

const DEFAULT_REFERRAL_SHARE_COPY =
  "I've been learning tech & interview prep on The Boring Education. Join using my invite link and start your first lesson:";

/** Builds pre-populated social share URLs (WhatsApp, LinkedIn, X) for an invite link. */
export const buildReferralShareIntents = (
  shareUrl: string,
  customMessage: string = DEFAULT_REFERRAL_SHARE_COPY,
): ReferralShareIntents => {
  const fullText = `${customMessage} ${shareUrl}`.trim();
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedFull = encodeURIComponent(fullText);

  return {
    message: fullText,
    whatsappUrl: `https://wa.me/?text=${encodedFull}`,
    linkedInUrl: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    xUrl: `https://twitter.com/intent/tweet?text=${encodeURIComponent(customMessage)}&url=${encodedUrl}`,
  };
};
