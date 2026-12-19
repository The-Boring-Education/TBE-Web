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

/** Where a recently active learner should continue (see CONTEXT.md → Next Step). */
export interface NextStep {
  itemType: LearnerEmailItemType;
  itemId: string;
  itemName: string;
  /** Chapter or question id. */
  stepId: string;
  stepTitle: string;
  /** Deep link to the step on Platform. */
  url: string;
  /** Finished chapters or questions in the item's current content. */
  done: number;
  /** Chapters or questions in the item's current content. */
  total: number;
}

/** Render context per shipped kind; a kind joins the Email Catalog by adding its context here. */
export interface LearnerEmailContext {
  COMPLETION_EMAIL: {
    item: {
      type: LearnerEmailItemType;
      id: string;
      name: string;
      slug: string;
    };
  };
  DAILY_NUDGE: {
    /** IST day, e.g. 2026-12-14. */
    dayKey: string;
    /** 1–7: days in the previous 7 with a Daily Period Score above 0. */
    daysLearned: number;
    nextStep: NextStep;
  };
  COMMUNITY_INVITE: {
    weekKey: string;
    inviteNumber: number;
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
  /** Compare the observed attempt count when reclaiming a failed completion. */
  retry?: { id: string; attempts: number };
}

export type LearnerEmailOutcome =
  | { status: "SENT"; key: string }
  | { status: "DRY_RUN"; key: string; subject: string }
  | { status: "FAILED"; key: string; reason: LearnerEmailFailureReason }
  | { status: "SKIPPED"; reason: LearnerEmailSkipReason };

export type LearnerEmailJob =
  "DAILY_NUDGE" | "COMMUNITY_INVITE" | "RETRY_FAILED";

export type LearnerEmailRunSkipReason = LearnerEmailSkipReason | "NO_NEXT_STEP";

export interface LearnerEmailRunInput {
  job: LearnerEmailJob;
  cursor?: string;
  dryRun?: boolean;
  maxSends?: number;
}

export interface LearnerEmailRunSummary {
  job: LearnerEmailJob;
  dryRun: boolean;
  switchedOff: boolean;
  processed: number;
  /** SENT, or DRY_RUN in dry runs. */
  sent: number;
  failed: number;
  skipped: Partial<Record<LearnerEmailRunSkipReason, number>>;
  /** Last learner id, or delivery id for RETRY_FAILED. */
  cursor: string | null;
  done: boolean;
}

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
