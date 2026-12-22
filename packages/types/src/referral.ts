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

export type AdminReferralStatusFilter = "ALL" | ReferralStatus;

export type AdminReferralFlagReason =
  "HIGH_UNCONVERTED_COUNT" | "BURST_SAME_DOMAIN" | "RAPID_JOIN_BURST";

export interface AdminReferralUserInfo {
  id: string;
  name: string;
  email: string;
}

export interface AdminReferralFlag {
  referrerId: string;
  referrerName: string;
  referrerEmail: string;
  referralCode: string;
  reason: AdminReferralFlagReason;
  joinedCount: number;
  successfulCount: number;
  detail: string;
}

export interface AdminReferralEntry {
  id: string;
  referralCode: string;
  status: ReferralStatus;
  rewardPoints: number;
  joinedAt: string;
  successfulAt?: string;
  referrer: AdminReferralUserInfo;
  referee: AdminReferralUserInfo;
}

export interface AdminReferralsTotals {
  totalJoined: number;
  totalSuccessful: number;
  conversionRate: number;
  totalPointsAwarded: number;
}

export interface AdminReferralsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** GET /api/v1/admin/referrals */
export interface AdminReferralsOverviewResponse {
  enabled: boolean;
  totals: AdminReferralsTotals;
  flags: AdminReferralFlag[];
  referrals: AdminReferralEntry[];
  pagination: AdminReferralsPagination;
}
