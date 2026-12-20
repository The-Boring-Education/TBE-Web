/**
 * Referrals — a learner's Referral Code and the /api/v1/referrals contracts
 * (see CONTEXT.md → Referrals).
 */
export type ReferralStatus = "JOINED" | "SUCCESSFUL";

export type ReferralValidationFailureReason =
  | "DISABLED"
  | "INVALID_FORMAT"
  | "NOT_FOUND"
  | "SELF_REFERRAL"
  | "ALREADY_ONBOARDED";

export interface MyReferralsSummary {
  /** Referrals with status JOINED or SUCCESSFUL. */
  totalJoined: number;
  totalSuccessful: number;
  /** Total REFER points awarded. */
  pointsEarned: number;
}

export interface MyReferralEntry {
  id: string;
  /** Masked, e.g. "Aarav K." — never the referee's email or phone. */
  refereeName: string;
  refereeImage?: string;
  status: ReferralStatus;
  joinedAt: string;
  successfulAt?: string;
}

/** GET /api/v1/referrals/me */
export interface MyReferralsResponse {
  enabled: boolean;
  referralCode: string | null;
  shareUrl: string | null;
  summary: MyReferralsSummary;
  referrals: MyReferralEntry[];
}

/** GET /api/v1/referrals/validate?code= */
export interface ValidateReferralResponse {
  valid: boolean;
  reason?: ReferralValidationFailureReason;
  /** Only the first word of the referrer's name, and only when valid. */
  referrerFirstName?: string;
}
