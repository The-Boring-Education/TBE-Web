import { getPeriodKey } from "@tbe/utils/leaderboard";

import { LEARNER_EMAIL_RETENTION_DAYS } from "@/lib/constants";
import { recordCommunityInviteInDB } from "@/lib/database/queries/learnerEmails";
import type { LearnerEmailCatalog } from "@/lib/interfaces";

import {
  communityInviteEmailTemplate,
  courseCompletionEmailTemplate,
  dailyNudgeEmailTemplate,
  sheetCompletionEmailTemplate,
} from "./templates";

/** Email Catalog: the only place a kind of Learner Email declares its rules. */
export const LEARNER_EMAIL_CATALOG: LearnerEmailCatalog = {
  COMPLETION_EMAIL: {
    kind: "COMPLETION_EMAIL",
    cadence: "TRIGGERED",
    preference: "completionEmails",
    siteSetting: "completionEmails",
    deliveryKey: (userId, { item }) =>
      `COMPLETION_EMAIL:${userId}:${item.type}:${item.id}`,
    render: (learner, context, links) =>
      context.item.type === "INTERVIEW_SHEET"
        ? sheetCompletionEmailTemplate(learner, context, links)
        : courseCompletionEmailTemplate(learner, context, links),
  },
  DAILY_NUDGE: {
    kind: "DAILY_NUDGE",
    cadence: "SCHEDULED",
    preference: "dailyNudges",
    siteSetting: "dailyNudges",
    deliveryKey: (userId, _context, now) =>
      `DAILY_NUDGE:${userId}:${getPeriodKey("DAILY", now)}`,
    scheduledDay: (now) => getPeriodKey("DAILY", now),
    retentionDays: LEARNER_EMAIL_RETENTION_DAYS,
    render: dailyNudgeEmailTemplate,
  },
  COMMUNITY_INVITE: {
    kind: "COMMUNITY_INVITE",
    cadence: "SCHEDULED",
    preference: "communityInvites",
    siteSetting: "communityInvites",
    deliveryKey: (userId, { weekKey }) =>
      `COMMUNITY_INVITE:${userId}:${weekKey}`,
    scheduledDay: (now) => getPeriodKey("DAILY", now),
    retentionDays: LEARNER_EMAIL_RETENTION_DAYS,
    render: communityInviteEmailTemplate,
    onSent: async (userId, _context, now) => {
      const { error } = await recordCommunityInviteInDB(userId, now);
      if (error) throw new Error(error);
    },
  },
};

export const isShippedLearnerEmailKind = (
  value: unknown,
): value is keyof LearnerEmailCatalog =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(LEARNER_EMAIL_CATALOG, value);
