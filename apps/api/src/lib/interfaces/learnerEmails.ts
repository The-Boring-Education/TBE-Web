import type { SiteSettingKey, SiteSettings } from "@tbe/types";
import type { Types } from "mongoose";

/** Learner Emails — see docs/specs/learner-emails/00-contracts.md. */
export type LearnerEmailKind =
  "COMPLETION_EMAIL" | "DAILY_NUDGE" | "COMMUNITY_INVITE";

export type LearnerEmailCadence = "TRIGGERED" | "SCHEDULED";

export type EmailPreferenceKey =
  "completionEmails" | "dailyNudges" | "communityInvites" | "leaderboardEmails";

export type LearnerEmailPreferenceKey = Exclude<
  EmailPreferenceKey,
  "leaderboardEmails"
>;

export type LearnerEmailSiteSetting = Extract<
  SiteSettingKey,
  "completionEmails" | "dailyNudges" | "communityInvites"
>;

export type LearnerEmailUnsubscribeScope = LearnerEmailPreferenceKey | "all";

export type LearnerEmailTokenScope =
  LearnerEmailUnsubscribeScope | "community-join";

export type LearnerEmailDeliveryStatus = "CLAIMED" | "SENT" | "FAILED";

export type LearnerEmailFailureReason = "REJECTED" | "TIMEOUT" | "ERROR";

export type LearnerEmailSkipReason =
  | "SWITCHED_OFF"
  | "NO_EMAIL"
  | "UNSUBSCRIBED"
  | "NOT_ALLOWLISTED"
  | "ALREADY_SENT"
  | "DAILY_LIMIT";

export type LearnerEmailItemType = "COURSE" | "INTERVIEW_SHEET";

/** Render context per shipped kind; a kind joins the Email Catalog by adding its context here. */
export interface LearnerEmailContext {
  COMPLETION_EMAIL: {
    item: {
      /** S2 widens this to LearnerEmailItemType once sheet emails ship. */
      type: Extract<LearnerEmailItemType, "COURSE">;
      id: string;
      name: string;
      slug: string;
    };
  };
}

export type ShippedLearnerEmailKind = keyof LearnerEmailContext &
  LearnerEmailKind;

export interface LearnerEmailLinks {
  unsubscribeKind: string;
  unsubscribeAll: string;
  managePreferences: string;
  communityJoin?: string;
}

export interface LearnerEmailDefinition<K extends ShippedLearnerEmailKind> {
  kind: K;
  cadence: LearnerEmailCadence;
  preference: LearnerEmailPreferenceKey;
  siteSetting: LearnerEmailSiteSetting;
  deliveryKey(
    userId: string,
    context: LearnerEmailContext[K],
    now: Date,
  ): string;
  /** SCHEDULED kinds only. */
  scheduledDay?(now: Date): string;
  /** Unset = keep the ledger row forever. */
  retentionDays?: number;
  render(
    learner: { name: string },
    context: LearnerEmailContext[K],
    links: LearnerEmailLinks,
  ): { subject: string; html: string };
  onSent?(
    userId: string,
    context: LearnerEmailContext[K],
    now: Date,
  ): Promise<void>;
}

export type LearnerEmailCatalog = {
  [K in ShippedLearnerEmailKind]: LearnerEmailDefinition<K>;
};

export interface SendLearnerEmailInput<K extends ShippedLearnerEmailKind> {
  kind: K;
  userId: string;
  context: LearnerEmailContext[K];
  now?: Date;
  dryRun?: boolean;
  /** Batch callers pass the switches they already read. */
  settings?: SiteSettings;
}

export type LearnerEmailOutcome =
  | { status: "SENT"; key: string }
  | { status: "DRY_RUN"; key: string; subject: string }
  | { status: "FAILED"; key: string; reason: LearnerEmailFailureReason }
  | { status: "SKIPPED"; reason: LearnerEmailSkipReason };

export interface LearnerEmailDeliveryModel {
  key: string;
  kind: LearnerEmailKind;
  userId: Types.ObjectId;
  status: LearnerEmailDeliveryStatus;
  attempts: number;
  context: Record<string, unknown>;
  scheduledDay?: string;
  failure?: { reason: LearnerEmailFailureReason; message: string };
  sentAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
