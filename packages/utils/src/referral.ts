import { getPlatformOrigin, REFERRAL_CODE_REGEX } from "@tbe/constants";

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
