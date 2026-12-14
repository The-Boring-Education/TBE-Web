// Export all hooks
export { useAdmin } from "./useAdmin";
export { useAdminData } from "./useAdmin";
export { default as useAnalytics } from "./useAnalytics";
export { default as useApi } from "./useApi";
export { default as useAPIResponseMapper } from "./useAPIResponseMapper";
export { default as useAuthAnalytics } from "./useAuthAnalytics";
export { default as useCashfreePayment } from "./useCashfreePayment";
export { default as useCertificate } from "./useCertificate";
export type {
  ContentFeedbackState,
  UseContentFeedbackProps,
} from "./useContentFeedback";
export { default as useContentFeedback } from "./useContentFeedback";
export { default as useFeedback } from "./useFeedback";

/** @deprecated Use `useGamification` from `@tbe/gamification` instead */
export { default as useGamification } from "./useGamification";
// useGamifiedAction → @tbe/gamification
// GamificationProvider → @tbe/gamification
export * from "./use-mobile";
export * from "./use-toast";
export { default as useChallenges } from "./useChallenges";
export { useChallengeProgress } from "./useChallenges";
export { default as useCopyLink } from "./useCopyLink";
export { useDailyPrepEncouragement } from "./useDailyPrepEncouragement";
export type { UseDsaCompletedQuestionsOptions } from "./useDsaCompletedQuestions";
export { default as useDsaCompletedQuestions } from "./useDsaCompletedQuestions";
export type { UseDsaPrepUrlSyncParams } from "./useDsaPrepUrlSync";
export { useDsaPrepUrlSync } from "./useDsaPrepUrlSync";
export { default as useDsaQuestions } from "./useDsaQuestions";
export { useDsaQuestionsForTopic } from "./useDsaQuestionsForTopic";
export type { TopicWithCount } from "./useDsaTopics";
export { default as useDsaTopics } from "./useDsaTopics";
export { useDsaTopicSummaries } from "./useDsaTopicSummaries";
export type { UseEmailPreferencesResult } from "./useEmailPreferences";
export { useEmailPreferences } from "./useEmailPreferences";
export * from "./useInstallPrompt";
export { default as useMediaQuery } from "./useMediaQuery";
export { default as useNotifications } from "./useNotifications";
export { default as useOnboarding } from "./useOnboarding";
export { default as useOptimizedNavigation } from "./useOptimizedNavigation";
export { default as usePaymentAccess } from "./usePaymentAccess";
export { default as usePaymentStatus } from "./usePaymentStatus";
export { default as usePDFFile } from "./usePDFFile";
export { default as useResumeParser } from "./usePDFFile";
export { usePrepLogs } from "./usePrepLogs";
export { usePrepStats } from "./usePrepStats";
export type { UseProductOnboardingGateOptions } from "./useProductOnboardingGate";
export { useProductOnboardingGate } from "./useProductOnboardingGate";
/** @deprecated Use `useGamification` from `@tbe/gamification` instead */
export { default as usePatternQuiz } from "./usePatternQuiz";
export { usePyGamification } from "./usePyGamification";
export { default as useQuestionStarred } from "./useQuestionStarred";
export { default as useQuizData } from "./useQuizData";
export { default as useResumeEvaluation } from "./useResumeEvaluation";
export { default as useScrollDirection } from "./useScrollDirection";
export { default as useScrollPosition } from "./useScrollPosition";
export type { UseSiteSearchResultsResult } from "./useSiteSearchResults";
export {
  normalizeSiteSearchQuery,
  useSiteSearchResults,
} from "./useSiteSearchResults";
export type { UseSiteSettingsResult } from "./useSiteSettings";
export { useSiteSettings } from "./useSiteSettings";
export { default as useSkillPlaylist } from "./useSkillPlaylist";
export { useStudyGuideTopic } from "./useStudyGuide";
export type { TrackingEventParams } from "./useTracking";
export { default as useTracking } from "./useTracking";
export { default as useUnskilledGraphData } from "./useUnskilledGraphData";
export { default as useUser } from "./useUser";
export { default as useUsername } from "./useUsername";
