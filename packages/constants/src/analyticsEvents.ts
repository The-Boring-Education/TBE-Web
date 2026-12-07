/**
 * Centralized GA4 event registry for all TBE apps.
 * Single source of truth — import ANALYTICS_EVENTS instead of string literals.
 */

/** Modern snake_case GA4 event names */
export const ANALYTICS_EVENTS = {
  // UI (automatic via delegated listeners)
  UI_CLICK: "UI_CLICK",
  UI_FORM_SUBMIT: "UI_FORM_SUBMIT",

  // Auth & lifecycle
  LOGIN_CLICK: "LOGIN_CLICK",
  LOGIN_REDIRECT_CLICK: "LOGIN_REDIRECT_CLICK",
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  SIGNUP_SUCCESS: "SIGNUP_SUCCESS",
  LOGOUT: "LOGOUT",
  USER_ACTIVATED: "USER_ACTIVATED",
  SIGNUP_CLICK: "SIGNUP_CLICK",

  // Onboarding
  ONBOARDING_NEXT: "ONBOARDING_NEXT",
  ONBOARDING_PREVIOUS: "ONBOARDING_PREVIOUS",
  ONBOARDING_SUBMIT: "ONBOARDING_SUBMIT",
  ONBOARDING_COMPLETE: "ONBOARDING_COMPLETE",
  ONBOARDING_ERROR: "ONBOARDING_ERROR",

  // Quiz
  QUIZ_START: "QUIZ_START",
  QUIZ_QUESTION_ANSWERED: "QUIZ_QUESTION_ANSWERED",
  QUIZ_COMPLETE: "QUIZ_COMPLETE",
  QUIZ_SCORE: "QUIZ_SCORE",
  QUIZ_SESSION_START: "QUIZ_SESSION_START",
  QUIZ_ANSWER_SUBMIT: "QUIZ_ANSWER_SUBMIT",
  QUIZ_SESSION_COMPLETE: "QUIZ_SESSION_COMPLETE",
  QUIZ_RESULTS_VIEW: "QUIZ_RESULTS_VIEW",

  // Course & learning
  COURSE_VIEW: "COURSE_VIEW",
  ENROLL_CLICK: "ENROLL_CLICK",

  // Prep Yatra
  PREP_LOG_CREATE: "PREP_LOG_CREATE",
  PREP_LOG_UPDATE: "PREP_LOG_UPDATE",
  PREP_LOG_DELETE: "PREP_LOG_DELETE",
  CHALLENGE_CREATE: "CHALLENGE_CREATE",
  CHALLENGE_UPDATE: "CHALLENGE_UPDATE",
  CHALLENGE_DELETE: "CHALLENGE_DELETE",
  CHALLENGE_LOG_CREATE: "CHALLENGE_LOG_CREATE",
  SKILL_ADD: "SKILL_ADD",
  SKILL_REMOVE: "SKILL_REMOVE",
  RECRUITER_CONTACT_CREATE: "RECRUITER_CONTACT_CREATE",
  RECRUITER_CONTACT_UPDATE: "RECRUITER_CONTACT_UPDATE",
  RECRUITER_CONTACT_DELETE: "RECRUITER_CONTACT_DELETE",

  // Resources
  SHARE_RESOURCE: "SHARE_RESOURCE",

  // DSA Yatra (Phase 3)
  DSA_QUESTION_VIEW: "DSA_QUESTION_VIEW",

  // Resume Yatra (Phase 3)
  RESUME_BUILDER_COMPLETE: "RESUME_BUILDER_COMPLETE",
  RESUME_SHARE: "RESUME_SHARE",

  // Site Search (`search` is GA4's recommended event name; keep it lowercase for GA4's search reports)
  SITE_SEARCH_OPENED: "SITE_SEARCH_OPENED",
  SEARCH: "search",
  SITE_SEARCH_NO_RESULTS: "SITE_SEARCH_NO_RESULTS",
  SITE_SEARCH_RESULT_CLICKED: "SITE_SEARCH_RESULT_CLICKED",

  // Legacy SCREAMING_SNAKE events (retained for GA4 historical continuity)
  USER_LOGIN: "USER_LOGIN",
  USER_LOGOUT: "USER_LOGOUT",
  COURSE_ENROLL: "COURSE_ENROLL",
  COURSE_COMPLETE: "COURSE_COMPLETE",
  COURSE_PROGRESS: "COURSE_PROGRESS",
  COURSE_CHAPTER_START: "COURSE_CHAPTER_START",
  COURSE_CHAPTER_COMPLETE: "COURSE_CHAPTER_COMPLETE",
  INTERVIEW_SHEET_ENROLL: "INTERVIEW_SHEET_ENROLL",
  INTERVIEW_SHEET_COMPLETE: "INTERVIEW_SHEET_COMPLETE",
  INTERVIEW_SHEET_PROGRESS: "INTERVIEW_SHEET_PROGRESS",
  QUESTION_START: "QUESTION_START",
  QUESTION_COMPLETE: "QUESTION_COMPLETE",
  QUESTION_HINT_USED: "QUESTION_HINT_USED",
  PROJECT_ENROLL: "PROJECT_ENROLL",
  PROJECT_COMPLETE: "PROJECT_COMPLETE",
  PROJECT_PROGRESS: "PROJECT_PROGRESS",
  PROJECT_CHAPTER_START: "PROJECT_CHAPTER_START",
  PROJECT_CHAPTER_COMPLETE: "PROJECT_CHAPTER_COMPLETE",
  WEBINAR_ENROLL: "WEBINAR_ENROLL",
  WEBINAR_JOIN: "WEBINAR_JOIN",
  WEBINAR_COMPLETE: "WEBINAR_COMPLETE",
  CERTIFICATE_GENERATED: "CERTIFICATE_GENERATED",
  CERTIFICATE_DOWNLOAD: "CERTIFICATE_DOWNLOAD",
  LEVEL_UP: "LEVEL_UP",
  POINTS_EARNED: "POINTS_EARNED",
  STREAK_ACHIEVEMENT: "STREAK_ACHIEVEMENT",
  PROFILE_COMPLETE: "PROFILE_COMPLETE",
  SOCIAL_SHARE: "SOCIAL_SHARE",
  FEEDBACK_SUBMITTED: "FEEDBACK_SUBMITTED",
  SEARCH_PERFORMED: "SEARCH_PERFORMED",
  FILTER_APPLIED: "FILTER_APPLIED",
  PAGE_VIEW_TIME: "PAGE_VIEW_TIME",
  VIDEO_WATCH_START: "VIDEO_WATCH_START",
  VIDEO_WATCH_COMPLETE: "VIDEO_WATCH_COMPLETE",
  DOWNLOAD_RESOURCE: "DOWNLOAD_RESOURCE",
  EXTERNAL_LINK_CLICK: "EXTERNAL_LINK_CLICK",
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

/** Legacy action names used with trackEvent({ action, category, label }) */
export const LEGACY_ANALYTICS_ACTIONS = [
  ANALYTICS_EVENTS.USER_LOGIN,
  ANALYTICS_EVENTS.USER_LOGOUT,
  ANALYTICS_EVENTS.COURSE_ENROLL,
  ANALYTICS_EVENTS.COURSE_COMPLETE,
  ANALYTICS_EVENTS.COURSE_PROGRESS,
  ANALYTICS_EVENTS.COURSE_CHAPTER_START,
  ANALYTICS_EVENTS.COURSE_CHAPTER_COMPLETE,
  ANALYTICS_EVENTS.INTERVIEW_SHEET_ENROLL,
  ANALYTICS_EVENTS.INTERVIEW_SHEET_COMPLETE,
  ANALYTICS_EVENTS.INTERVIEW_SHEET_PROGRESS,
  ANALYTICS_EVENTS.QUESTION_START,
  ANALYTICS_EVENTS.QUESTION_COMPLETE,
  ANALYTICS_EVENTS.QUESTION_HINT_USED,
  ANALYTICS_EVENTS.PROJECT_ENROLL,
  ANALYTICS_EVENTS.PROJECT_COMPLETE,
  ANALYTICS_EVENTS.PROJECT_PROGRESS,
  ANALYTICS_EVENTS.PROJECT_CHAPTER_START,
  ANALYTICS_EVENTS.PROJECT_CHAPTER_COMPLETE,
  ANALYTICS_EVENTS.WEBINAR_ENROLL,
  ANALYTICS_EVENTS.WEBINAR_JOIN,
  ANALYTICS_EVENTS.WEBINAR_COMPLETE,
  ANALYTICS_EVENTS.CERTIFICATE_GENERATED,
  ANALYTICS_EVENTS.CERTIFICATE_DOWNLOAD,
  ANALYTICS_EVENTS.LEVEL_UP,
  ANALYTICS_EVENTS.POINTS_EARNED,
  ANALYTICS_EVENTS.STREAK_ACHIEVEMENT,
  ANALYTICS_EVENTS.PROFILE_COMPLETE,
  ANALYTICS_EVENTS.SOCIAL_SHARE,
  ANALYTICS_EVENTS.FEEDBACK_SUBMITTED,
  ANALYTICS_EVENTS.SEARCH_PERFORMED,
  ANALYTICS_EVENTS.FILTER_APPLIED,
  ANALYTICS_EVENTS.PAGE_VIEW_TIME,
  ANALYTICS_EVENTS.VIDEO_WATCH_START,
  ANALYTICS_EVENTS.VIDEO_WATCH_COMPLETE,
  ANALYTICS_EVENTS.DOWNLOAD_RESOURCE,
  ANALYTICS_EVENTS.EXTERNAL_LINK_CLICK,
] as const;

export type LegacyAnalyticsAction = (typeof LEGACY_ANALYTICS_ACTIONS)[number];

export type AnalyticsCategory =
  | "User"
  | "Course"
  | "InterviewSheet"
  | "Project"
  | "Webinar"
  | "Question"
  | "Gamification"
  | "Engagement"
  | "Learning"
  | "Achievement"
  | "Social";

export type AnalyticsLabel =
  | "User Logged In"
  | "User Logged Out"
  | "Course Enrolled"
  | "Course Completed"
  | "Course Progress"
  | "Chapter Started"
  | "Chapter Completed"
  | "Interview Sheet Enrolled"
  | "Interview Sheet Completed"
  | "Interview Sheet Progress"
  | "Question Started"
  | "Question Completed"
  | "Question Hint Used"
  | "Project Enrolled"
  | "Project Completed"
  | "Project Progress"
  | "Project Chapter Started"
  | "Project Chapter Completed"
  | "Webinar Enrolled"
  | "Webinar Joined"
  | "Webinar Completed"
  | "Certificate Generated"
  | "Certificate Download"
  | "Level Up Achievement"
  | "Points Earned"
  | "Streak Achievement"
  | "Profile Completed"
  | "Content Shared"
  | "Feedback Submitted"
  | "Search Query"
  | "Filter Applied"
  | "Time Spent"
  | "Video Started"
  | "Video Completed"
  | "Resource Downloaded"
  | "External Link Clicked";

/** Events queried by GA4 Data API for activation reporting */
export const GROWTH_ANALYTICS_ACTIVATION_EVENTS = [
  ANALYTICS_EVENTS.SIGNUP_SUCCESS,
  ANALYTICS_EVENTS.USER_ACTIVATED,
] as const;

export type GrowthAnalyticsActivationEvent =
  (typeof GROWTH_ANALYTICS_ACTIVATION_EVENTS)[number];

/** Per-event param shapes for typed trackEvent (extend as needed) */
export interface AnalyticsEventParamsMap {
  [ANALYTICS_EVENTS.UI_CLICK]: {
    interaction_type?: string;
    element_tag?: string;
    element_id?: string;
    click_label?: string;
    surface?: string;
    link_href?: string;
    is_outbound?: boolean;
  };
  [ANALYTICS_EVENTS.UI_FORM_SUBMIT]: {
    interaction_type?: string;
    form_name?: string;
    surface?: string;
  };
  [ANALYTICS_EVENTS.LOGIN_SUCCESS]: { user_id: string };
  [ANALYTICS_EVENTS.SIGNUP_SUCCESS]: { user_id: string };
  [ANALYTICS_EVENTS.LOGOUT]: { user_id: string };
  [ANALYTICS_EVENTS.USER_ACTIVATED]: {
    user_id: string;
    product_id?: string;
  };
  [ANALYTICS_EVENTS.QUIZ_START]: { quiz_id: string };
  [ANALYTICS_EVENTS.QUIZ_QUESTION_ANSWERED]: {
    quiz_id: string;
    question_id: string;
    correct: boolean;
  };
  [ANALYTICS_EVENTS.QUIZ_COMPLETE]: { quiz_id: string };
  [ANALYTICS_EVENTS.QUIZ_SCORE]: { quiz_id: string; score: number };
  [ANALYTICS_EVENTS.COURSE_VIEW]: { course_id: string };
  [ANALYTICS_EVENTS.ENROLL_CLICK]: { course_id: string };
  [ANALYTICS_EVENTS.DSA_QUESTION_VIEW]: {
    question_id: string;
    topic?: string;
  };
  [ANALYTICS_EVENTS.RESUME_BUILDER_COMPLETE]: { score: number };
  [ANALYTICS_EVENTS.RESUME_SHARE]: { score?: number };
  [ANALYTICS_EVENTS.SITE_SEARCH_OPENED]: {
    source: "trigger" | "shortcut";
    surface_app: string;
  };
  [ANALYTICS_EVENTS.SEARCH]: { search_term: string; result_count: number };
  [ANALYTICS_EVENTS.SITE_SEARCH_NO_RESULTS]: { search_term: string };
  [ANALYTICS_EVENTS.SITE_SEARCH_RESULT_CLICKED]: {
    search_term: string;
    result_kind: string;
    result_rank: number;
    destination_app: string;
  };
}

export type AnalyticsEventParams<E extends AnalyticsEventName> =
  E extends keyof AnalyticsEventParamsMap
    ? AnalyticsEventParamsMap[E]
    : Record<string, unknown>;
