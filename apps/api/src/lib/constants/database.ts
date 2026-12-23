const DATABASE_MODELS = {
  PROJECT: "Project",
  USER: "User",
  USER_PROJECT: "UserProject",
  COURSE: "Course",
  INTERVIEW_SHEET: "InterviewSheet",
  COURSE_SECTION: "CourseSection",
  COURSE_CHAPTER: "CourseChapter",
  USER_COURSE: "UserCourse",
  USER_SHEET: "UserSheet",
  USER_APTITUDE_TOPIC: "UserAptitudeTopic",
  PLAYLIST: "Playlist",
  USER_PLAYLIST: "UserPlaylist",
  WEBINAR: "Webinar",
  CERTIFICATE: "Certificate",
  NOTIFICATION: "Notification",
  GAMIFICATION: "Gamification",
  JOB: "Job",
  FEEDBACK: "Feedback",
  CONTENT_FEEDBACK: "ContentFeedback",
  JOB_AGGREGATE: "JobAggregate",
  PAYMENT: "Payment",
  SUBSCRIPTIONS: "Subscriptions",
  RECRUITER: "Recruiters",
  PREP_LOG: "PrepLog",
  CHALLENGE: "Challenge",
  CHALLENGE_LOG: "ChallengeLog",
  MENTORSHIP: "Mentorship",
  QUIZ: "Quiz",
  QUIZ_ATTEMPT: "QuizAttempt",
  QUIZ_SESSION: "QuizSession",
  USER_QUESTION_PERFORMANCE: "UserQuestionPerformance",
  USER_QUIZ_ANALYTICS: "UserQuizAnalytics",
  LEADERBOARD: "Leaderboard",
  USER_INTEREST: "UserInterest",
  COUPON: "Coupon",
  DSA_QUESTION: "DSAQuestion",
  APTITUDE_TOPIC: "AptitudeTopic",
  CORE_SUBJECT: "CoreSubject",
  STUDY_GUIDE: "StudyGuide",
  /** Admin-configured INR prices for subscription SKUs (productType + planKey) */
  SUBSCRIPTION_PLAN: "SubscriptionPlan",
  USER_ACTIVITY_LOG: "UserActivityLog",
  ADMIN_USER: "AdminUser",
  POINT_EVENT: "PointEvent",
  LEARNING_CREDIT: "LearningCredit",
  PERIOD_SCORE: "PeriodScore",
  PERIOD_CLOSE: "PeriodClose",
  CONTRIBUTOR: "Contributor",
  CONTRIBUTION: "Contribution",
  SITE_SETTING: "SiteSetting",
  SUCCESS_STORY: "SuccessStory",
  REFERRAL: "Referral",
  LEARNER_EMAIL_DELIVERY: "LearnerEmailDelivery",
};

export {
  BASELINE_CATEGORY_XP,
  CAPTAIN_XP_THRESHOLD,
  CATEGORY_TO_TYPE_GROUP,
  CONTRIBUTION_CATEGORIES,
  CONTRIBUTION_STATUS,
  CONTRIBUTION_TYPE_GROUPS,
  type ContributionCategoryType,
  type ContributionStatusType,
  type ContributionTypeGroup,
  CONTRIBUTOR_ROLES,
  type ContributorRoleType,
} from "@tbe/constants";

export const FEEDBACK_TYPES = [
  "GENERAL",
  "DSA_QUESTION",
  "INTERVIEW_SHEET",
  "SHIKSHA_COURSE",
  "SHIKSHA_CHAPTER",
  "CORE_SUBJECT",
  "APTITUDE_TOPIC",
  "RESOURCE_GUIDE",
  "QUIZ",
  "PREP_CHALLENGE",
  "CERTIFICATE",
] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const PRODUCT_TYPE = [
  "INTERVIEW_SHEET",
  "SHIKSHA",
  "PROJECTS",
  "PREPYATRA",
  "DSA_YATRA",
  "ONCAMPUS",
  "WEBINAR",
  "GENERAL",
] as const;
export type ProductType = (typeof PRODUCT_TYPE)[number];

export const PAYMENT_STATUS = [
  "PENDING",
  "SUCCESS",
  "FAILED",
  "REFUNDED",
] as const;
export type PaymentStatusType = (typeof PAYMENT_STATUS)[number];

export const PAYMENT_FULFILLMENT_STATUS = [
  "PENDING",
  "DONE",
  "FAILED",
] as const;
export type PaymentFulfillmentStatusType =
  (typeof PAYMENT_FULFILLMENT_STATUS)[number];

export const ACCESS_RECORD_SOURCES = [
  "PURCHASE",
  "ADMIN_GRANT",
  "BACKFILL",
] as const;
export type AccessRecordSource = (typeof ACCESS_RECORD_SOURCES)[number];

/** End date stored on Access Records that never end. */
export const LIFETIME_EXPIRY = new Date("2099-12-31T00:00:00.000Z");

export const APPLICATION_STATUS = [
  "Screening",
  "Interviewing",
  "Final Round Done",
  "Offer Letter",
  "Rejected",
  "Not Interested",
];

export type ApplicationStatusType = (typeof APPLICATION_STATUS)[number];

export const INTEREST_EVENT_TYPES = [
  "PREPYATRA_SUBSCRIPTION",
  "AI_MENTOR",
  "WEBAPP_SUBSCRIPTION",
  "COHORT_PROGRAM",
  "NEWSLETTER",
  "BETA_FEATURE",
] as const;

export type InterestEventType = (typeof INTEREST_EVENT_TYPES)[number];

const modelSelectParams = {
  coursePreview:
    "_id name slug coverImageURL description liveOn isPremium roadmap price discountPercentage status difficultyLevel chapters._id chapters.name chapters.key chapters.isOptional chapters.type",
  projectPreview: "_id name slug coverImageURL description isActive",
};

export { DATABASE_MODELS, modelSelectParams };
