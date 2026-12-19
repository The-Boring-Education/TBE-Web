import type {
  LearnerEmailDeliveryStatus,
  LearnerEmailFailureReason,
  LearnerEmailJob,
  LearnerEmailKind,
  LearnerEmailPreferenceKey,
  LearnerEmailTokenScope,
  LearnerEmailUnsubscribeScope,
} from "@/lib/interfaces";

export const LEARNER_EMAIL_KINDS: LearnerEmailKind[] = [
  "COMPLETION_EMAIL",
  "DAILY_NUDGE",
  "COMMUNITY_INVITE",
];

export const LEARNER_EMAIL_DELIVERY_STATUSES: LearnerEmailDeliveryStatus[] = [
  "CLAIMED",
  "SENT",
  "FAILED",
];

export const LEARNER_EMAIL_FAILURE_REASONS: LearnerEmailFailureReason[] = [
  "REJECTED",
  "TIMEOUT",
  "ERROR",
];

export const LEARNER_EMAIL_PREFERENCE_KEYS: LearnerEmailPreferenceKey[] = [
  "completionEmails",
  "dailyNudges",
  "communityInvites",
];

export const LEARNER_EMAIL_UNSUBSCRIBE_SCOPES: LearnerEmailUnsubscribeScope[] =
  [...LEARNER_EMAIL_PREFERENCE_KEYS, "all"];

export const LEARNER_EMAIL_TOKEN_SCOPES: LearnerEmailTokenScope[] = [
  ...LEARNER_EMAIL_UNSUBSCRIBE_SCOPES,
  "community-join",
];

/** How each Email Preference is named in footers and on the unsubscribe page. */
export const LEARNER_EMAIL_PREFERENCE_LABELS: Record<
  LearnerEmailPreferenceKey,
  string
> = {
  completionEmails: "Completion Emails",
  dailyNudges: "Daily Nudges",
  communityInvites: "Community Invites",
};

export const LEARNER_EMAIL_DEFAULT_PLATFORM_URL =
  "https://www.theboringeducation.com";

/** Scheduled Run jobs that have shipped. */
export const LEARNER_EMAIL_JOBS: LearnerEmailJob[] = [
  "DAILY_NUDGE",
  "COMMUNITY_INVITE",
  "RETRY_FAILED",
];

export const COMMUNITY_INVITE_LIMIT = 4;
export const COMMUNITY_INVITE_WINDOW_DAYS = 90;

/** Scheduled Run pacing (00-contracts §11). */
export const LEARNER_EMAIL_RUN = {
  PAGE_SIZE: 50,
  CONCURRENCY: 5,
  TIME_BUDGET_MS: 40_000,
  DEFAULT_MAX_SENDS: 1000,
} as const;

/** Ledger rows of recurring kinds expire after this many days. */
export const LEARNER_EMAIL_RETENTION_DAYS = 180;

/** The Daily Nudge looks back this many IST days for learning. */
export const DAILY_NUDGE_WINDOW_DAYS = 7;
