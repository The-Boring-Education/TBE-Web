import type { LearnerEmailCatalog } from "@/lib/interfaces";

import {
  courseCompletionEmailTemplate,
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
};

export const isShippedLearnerEmailKind = (
  value: unknown,
): value is keyof LearnerEmailCatalog =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(LEARNER_EMAIL_CATALOG, value);
