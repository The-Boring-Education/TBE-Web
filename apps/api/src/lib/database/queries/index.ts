// Export all database queries (non-conflicting ones)
export * from "./admin-purchases";
export * from "./admin-user";
export * from "./aptitude";
export * from "./certificate";
export * from "./common";
export * from "./content-feedback";
export * from "./content-sync";
export * from "./contentOrder";
export * from "./contribution";
export * from "./contributor";
export * from "./core-subjects";
export * from "./coupon";
export * from "./courseBundle";
export * from "./courseCoupons";
export * from "./dsayatra";
export * from "./email";
export * from "./feedback";
export * from "./interview-prep";
export * from "./leaderboard";
export * from "./leaderboardBackfill";
export * from "./learnerEmailAudiences";
export * from "./learnerEmails";
export * from "./learningAward";
export * from "./notification";
export * from "./payment";
export * from "./periodClose";
export * from "./pointLedger";
export * from "./prepyatra";
export * from "./project";
export * from "./quiz";
export * from "./referral";
export * from "./search";
export * from "./shiksha";
export * from "./siteSetting";
export * from "./streak";
export * from "./subscription-plan";
export * from "./successStory";
export * from "./unskilled";
export * from "./user";
export * from "./user-aptitude-topic";
export * from "./userInterest";
export * from "./webinar";
export * from "./youfocus";

// Export enhanced quiz functions (keep original names for main functions)
export {
  completeQuizSessionInDB,
  createQuizSessionInDB,
  getActiveSessionsFromDB,
  getQuizAdminAnalyticsFromDB,
  getQuizLeaderboardFromDB,
  getUserAnalyticsFromDB,
  getUserQuizSessionsFromDB,
  submitAnswerInDB,
  updateUserAnalyticsInDB,
  updateUserQuestionPerformance,
} from "./enhancedQuiz";

// Export gamification functions
export {
  addGamificationDocInDB,
  getUserPointsFromDB,
  handleGamificationPoints,
  logUserActivityForStreak,
  updateUserPointsInDB,
} from "./gamification";

// Export user quiz attempt functions (alias the conflicting ones)
export {
  addUserQuizAttemptToDB,
  getQuizAdminAnalyticsFromDB as getUserQuizAdminAnalyticsFromDB,
  getLeaderboardFromDB as getUserQuizLeaderboardFromDB,
  getUserQuizPerformanceFromDB,
} from "./userQuizAttempt";
