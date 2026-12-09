import type { AnalyticsEventName } from "./events";
import { ANALYTICS_EVENTS as E } from "./events";

export interface FunnelStep {
  event: AnalyticsEventName;
  label: string;
}

export interface FunnelDefinition {
  name: string;
  description: string;
  steps: readonly FunnelStep[];
  /** Open funnel: users may enter at any step. Default closed (must start at step 1). */
  isOpen?: boolean;
}

/**
 * Product funnels, defined once and reused by the admin funnel report
 * (`GET /api/v1/admin/growth-analytics?type=funnel&funnel=<id>`) and by GA4
 * Funnel explorations (docs/analytics/README.md). Every step must be a catalog
 * event that is actually fired somewhere.
 */
export const ANALYTICS_FUNNELS = {
  activation: {
    name: "Signup → Activation",
    description:
      "Visitor clicks login, signs up, submits onboarding and becomes an activated user.",
    steps: [
      { event: E.LOGIN_CLICK, label: "Clicked login" },
      { event: E.SIGN_UP, label: "Signed up" },
      { event: E.ONBOARDING_SUBMIT, label: "Submitted onboarding" },
      { event: E.USER_ACTIVATED, label: "Activated" },
    ],
  },
  checkout: {
    name: "Checkout → Purchase",
    description:
      "Learner opens checkout with a price, starts payment, and the payment succeeds (server-confirmed).",
    steps: [
      { event: E.BEGIN_CHECKOUT, label: "Viewed checkout" },
      { event: E.ADD_PAYMENT_INFO, label: "Started payment" },
      { event: E.PURCHASE, label: "Paid" },
    ],
  },
  course: {
    name: "Course learning",
    description: "Enroll in a Shiksha course through to completing it.",
    steps: [
      { event: E.COURSE_ENROLL, label: "Enrolled" },
      { event: E.COURSE_CHAPTER_START, label: "Opened a chapter" },
      { event: E.COURSE_CHAPTER_COMPLETE, label: "Completed a chapter" },
      { event: E.COURSE_COMPLETE, label: "Completed course" },
    ],
  },
  interview_sheet: {
    name: "Interview sheet practice",
    description: "Enroll in an interview sheet through to completing it.",
    steps: [
      { event: E.INTERVIEW_SHEET_ENROLL, label: "Enrolled" },
      { event: E.QUESTION_START, label: "Opened a question" },
      { event: E.QUESTION_COMPLETE, label: "Solved a question" },
      { event: E.INTERVIEW_SHEET_COMPLETE, label: "Completed sheet" },
    ],
  },
  project: {
    name: "Project building",
    description: "Enroll in a project through to completing it.",
    steps: [
      { event: E.PROJECT_ENROLL, label: "Enrolled" },
      { event: E.PROJECT_CHAPTER_COMPLETE, label: "Completed a chapter" },
      { event: E.PROJECT_COMPLETE, label: "Completed project" },
    ],
  },
  quiz: {
    name: "Quiz",
    description: "Start a quiz, finish it and look at the results.",
    steps: [
      { event: E.QUIZ_START, label: "Started quiz" },
      { event: E.QUIZ_COMPLETE, label: "Finished quiz" },
      { event: E.QUIZ_RESULTS_VIEW, label: "Viewed results" },
    ],
  },
  dsa_practice: {
    name: "DSA practice",
    description: "Open a DSA question and mark it solved.",
    steps: [
      { event: E.DSA_QUESTION_VIEW, label: "Viewed question" },
      { event: E.QUESTION_COMPLETE, label: "Solved question" },
    ],
  },
  site_search: {
    name: "Site search",
    description: "Open site search, search, and click a result.",
    steps: [
      { event: E.SITE_SEARCH_OPEN, label: "Opened search" },
      { event: E.SEARCH, label: "Searched" },
      { event: E.SITE_SEARCH_RESULT_CLICK, label: "Clicked a result" },
    ],
  },
} as const satisfies Record<string, FunnelDefinition>;

export type AnalyticsFunnelId = keyof typeof ANALYTICS_FUNNELS;

export const ANALYTICS_FUNNEL_IDS = Object.keys(
  ANALYTICS_FUNNELS,
) as AnalyticsFunnelId[];

export const isAnalyticsFunnelId = (
  value: unknown,
): value is AnalyticsFunnelId =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(ANALYTICS_FUNNELS, value);

export const getFunnel = (id: AnalyticsFunnelId): FunnelDefinition =>
  ANALYTICS_FUNNELS[id];
