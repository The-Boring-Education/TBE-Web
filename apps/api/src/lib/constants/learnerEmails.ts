import type {
  LearnerEmailDeliveryStatus,
  LearnerEmailFailureReason,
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
