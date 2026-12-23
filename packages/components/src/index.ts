// Export all components from the package
export * from "./course-landing";

// Admin Components
export {
  AdminAreaChart,
  AdminBarChart,
  AdminLineChart,
  AdminPieChart,
} from "./admin/AdminCharts";
export { default as AdminLayout } from "./admin/AdminLayout";
export { default as AdminStats } from "./admin/AdminStats";
export { default as AdminTable } from "./admin/AdminTable";

// Learn Page Components
export type {
  CourseChapter,
  CourseLearningSpaceProps,
} from "./learn/CourseLearningSpace";
export { CourseLearningSpace } from "./learn/CourseLearningSpace";
export type { InterviewSheetCoverProps } from "./learn/InterviewSheetCover";
export {
  InterviewSheetCover,
  resolveTechBranding,
} from "./learn/InterviewSheetCover";
export type {
  LearnBreadcrumbItem,
  LearnBreadcrumbProps,
} from "./learn/LearnBreadcrumb";
export { LearnBreadcrumb } from "./learn/LearnBreadcrumb";
export type { LearnButtonProps } from "./learn/LearnButton";
export { LearnButton } from "./learn/LearnButton";
export type { LearnDashboardContainerProps } from "./learn/LearnDashboardContainer";
export { LearnDashboardContainer } from "./learn/LearnDashboardContainer";
export type { PersonalizationLoaderProps } from "./learn/PersonalizationLoader";
export { PersonalizationLoader } from "./learn/PersonalizationLoader";
export type { PersonalizationQuizData } from "./learn/PersonalizationQuiz";
export { PersonalizationQuiz } from "./learn/PersonalizationQuiz";
export {
  getQuizLogo,
  prefetchQuizData,
  QuizCatalogSpace,
} from "./learn/QuizCatalogSpace";
export { QuizPlaySpace } from "./learn/QuizPlaySpace";
export type {
  SheetLearningSpaceProps,
  SheetQuestion,
} from "./learn/SheetLearningSpace";
export {
  prefetchSheetData,
  SheetLearningSpace,
} from "./learn/SheetLearningSpace";
export type { LearnTypographyToken } from "./learn/typography";
export { LEARN_TYPOGRAPHY } from "./learn/typography";

// Common Components
export { default as Accordion } from "./common/Accordion";
export { default as AccordionLinkItem } from "./common/Accordion/AccordionLinkItem";
export type { AccordionListItem } from "./common/Accordion/AccordionList";
export { default as AccordionList } from "./common/Accordion/AccordionList";
export { default as Alert } from "./common/Alert";
export { default as AnalyticsSurface } from "./common/Analytics/AnalyticsSurface";
export { default as AnalyticsWrapper } from "./common/Analytics/AnalyticsWrapper";
export { default as Banner } from "./common/Banner";
export {
  ActionBanner,
  BannerVariantA,
  BannerVariantB,
  BannerVariantC,
} from "./common/Banner";
export { default as Button } from "./common/Buttons/Button";
export { default as CopyButton } from "./common/Buttons/CopyButton";
export { default as FloatingActionButton } from "./common/Buttons/FloatingActionButton";
export { default as LinkButton } from "./common/Buttons/LinkButton";
export { default as LoginRedirectButton } from "./common/Buttons/LoginRedirectButton";
export { default as LoginWithGoogleButton } from "./common/Buttons/LoginWithGoogleButton";
export { default as LogoutButton } from "./common/Buttons/LogoutButton";
export { default as ScrollToTopBottomButton } from "./common/Buttons/ScrollToTopBottomButton";
export { default as StarButton } from "./common/Buttons/StarButton";
export { default as ToggleButton } from "./common/Buttons/ToggleButton";
export { default as UserPointButton } from "./common/Buttons/UserPointButton";
export { default as Carousel } from "./common/Carousel";
/** @deprecated Use `CelebrationAnimation` from `@tbe/gamification` instead */
export { default as CelebrationAnimation } from "./common/CelebrationAnimation";
export { default as CertificateBanner } from "./common/Certificate/CertificateBanner";
export { default as CertificateContent } from "./common/Certificate/CertificateContent";
export { default as CertificateModal } from "./common/CertificateModal";
export { default as ComingSoon } from "./common/ComingSoon";
export type {
  TrackEnrollmentType,
  UseTrackEnrollmentParams,
  UseTrackEnrollmentResult,
} from "./common/Enrollment/useTrackEnrollment";
export { default as useTrackEnrollment } from "./common/Enrollment/useTrackEnrollment";
export { default as CheckboxButton } from "./common/Form/CheckboxButton";
export { default as InputFieldContainer } from "./common/Form/InputFieldContainer";
export { default as RadioButton } from "./common/Form/RadioButton";
export { default as RadioInputField } from "./common/Form/RadioInputField";
export { default as SelectInput } from "./common/Form/SelectInput";
export { default as GamificationDemo } from "./common/GamificationDemo";
export { default as GamificationToast } from "./common/GamificationToast";
export type {
  DifficultyGroupedListProps,
  DifficultyGroupLabel,
  ExpandableGroupsState,
} from "./common/GroupedList";
export {
  DifficultyGroupedList,
  getDifficultyGroupLabel,
  getSortedDifficultyGroupEntries,
  groupItemsByDifficulty,
  mapInterviewPriorityToDifficultyGroup,
  normalizeDifficultyGroupKey,
  STANDARD_DIFFICULTY_GROUPS_DEFAULT_EXPANDED,
  STANDARD_DIFFICULTY_LABELS,
  STANDARD_DIFFICULTY_ORDER,
  useExpandableGroups,
} from "./common/GroupedList";
export { default as BackgroundImage } from "./common/Images/BackgroundImage";
export { default as Image } from "./common/Images/Image";
export { default as ImageLink } from "./common/Images/ImageLink";
export { default as Logo } from "./common/Images/Logo";
export { default as ProductLogo } from "./common/Images/ProductLogo";
export { default as UserAvatar } from "./common/Images/UserAvatar";
export { default as ChapterLink } from "./common/Learning/ChapterLink";
export {
  CourseOffer,
  default as CoursePriceTag,
  useCurrentOffer,
} from "./common/Learning/CoursePriceTag";
export { default as LearningChapterList } from "./common/Learning/LearningChapterList";
export { default as LearningQuestionList } from "./common/Learning/LearningQuestionList";
export { default as LearningSidebarList } from "./common/Learning/LearningSidebarList";
export { default as LearningSidebarPanel } from "./common/Learning/LearningSidebarPanel";
export { default as LockedStepCard } from "./common/Learning/LockedStepCard";
export { default as QuestionLink } from "./common/Learning/QuestionLink";
export { default as LoadingIndicator } from "./common/LoadingIndicator";
export { default as LoadingSpinner } from "./common/LoadingSpinner";
export { default as Marquee } from "./common/Marquee";
export { default as MDXRenderer } from "./common/MDXRenderer";
export { sanitizeHTML } from "./common/MDXRenderer/sanitize";
export { default as Modal } from "./common/Modal";
export { default as NotificationPopover } from "./common/Notification";
export { default as Pill } from "./common/Pill";
export { default as IconPill } from "./common/Pill/IconPill";
export type {
  OneTimePricingPageProps,
  OneTimePricingStat,
  OneTimePricingTrustSignal,
  PricingAccentTheme,
  PricingFaqAccordionProps,
  PricingFaqItem,
  SubscriptionPricingPlanCardProps,
} from "./common/pricing";
export {
  getPricingPlanThemeClasses,
  OneTimePricingPage,
  PricingFaqAccordion,
  pricingPlanCardClassName,
  SubscriptionPricingPlanCard,
} from "./common/pricing";
export { default as CircularProgressBar } from "./common/ProgressBar/CircularProgressBar";
export { default as LinerProgressBar } from "./common/ProgressBar/LinerProgressBar";
export { PublicPageSpinner } from "./common/publicJourney";
export { DifficultyQuestionList, QuestionRow } from "./common/QuestionList";
export type { ResourceTooltipProps } from "./common/ResourceTooltip";
export { default as ResourceTooltip } from "./common/ResourceTooltip";
export { default as TabComponent } from "./common/Tab";
export { default as Toast } from "./common/Toast";
export { default as Link } from "./common/Typography/Link";
export { default as Text } from "./common/Typography/Text";
export type {
  DifficultyQuestionListProps,
  QuestionRowProps,
} from "@tbe/interface";
// Container Components - Cards
export { default as AboutTBE } from "./containers/Cards/AboutTBE";
export { default as AptitudeQuestionCard } from "./containers/Cards/AptitudeQuestionCard";
export { default as AptitudeQuizPanel } from "./containers/Cards/AptitudeQuizPanel";
export { default as AptitudeStudyGuide } from "./containers/Cards/AptitudeStudyGuide";
export { default as CardContainerA } from "./containers/Cards/CardContainerA";
export { default as CardContainerB } from "./containers/Cards/CardContainerB";
export { default as DsaQuestionCodeEditor } from "./containers/Cards/dsa-code-editor/DsaQuestionCodeEditor";
export * from "./containers/Cards/dsa-code-editor/types";
export {
  CommonMistakesSection,
  ConstraintsSection,
  EnhancedExamplesSection,
  FirstPrinciplesSection,
  HowToApproachSection,
  PseudoCodeSection,
  WaysToSolveSection,
  WorkingCodeSection,
} from "./containers/Cards/dsa-sections";
export type { DsaPrepWorkspaceProps } from "./containers/Cards/DsaPrepWorkspace";
export { default as DsaPrepWorkspace } from "./containers/Cards/DsaPrepWorkspace";
export type { DsaTopicSidebarProps } from "./containers/Cards/DsaTopicSidebar";
export { default as DsaTopicSidebar } from "./containers/Cards/DsaTopicSidebar";
export type { DsaUpsellModalProps } from "./containers/Cards/DsaUpsellModal";
export { default as DsaUpsellModal } from "./containers/Cards/DsaUpsellModal";
export { default as ExampleCard } from "./containers/Cards/ExampleCard";
export { default as FeedbackPopup } from "./containers/Cards/FeedbackPopup";
export type { FreemiumLockBannerProps } from "./containers/Cards/FreemiumLockBanner";
export { default as FreemiumLockBanner } from "./containers/Cards/FreemiumLockBanner";
export { default as GitHubIssuesContainer } from "./containers/Cards/GitHubIssuesContainer";
export { default as LoginCard } from "./containers/Cards/LoginCard";
export {
  getSafeRedirectPath,
  default as LoginCardNew,
} from "./containers/Cards/LoginCardNew";
export { default as MentorshipCard } from "./containers/Cards/MentorshipCard";
export { default as NotificationContainer } from "./containers/Cards/NotificationContainer";
export { default as PaymentCard } from "./containers/Cards/PaymentCard";
export { default as PlaylistSkillCard } from "./containers/Cards/PlaylistSkillCard";
export { default as QuestionDetailPanel } from "./containers/Cards/QuestionDetailPanel";
export { default as QuizSection } from "./containers/Cards/QuizSection";
export { default as SheetCard } from "./containers/Cards/SheetCard";
export { default as ShikshaCard } from "./containers/Cards/ShikshaCard";
export { default as StudyGuideNav } from "./containers/Cards/StudyGuideNav";
export { default as StudyGuideReader } from "./containers/Cards/StudyGuideReader";
export { default as Testimonials } from "./containers/Cards/Testimonials";
export { default as UserLevelProgressContainer } from "./containers/Cards/UserLevelProgressContainer";
export { default as WeAlreadyTaughtAt } from "./containers/Cards/WeAlreadyTaughtAt";
export { default as WebinarCard } from "./containers/Cards/WebinarCard";
export type { ContentFeedbackWidgetProps } from "./containers/Feedback/ContentFeedbackWidget";
export { default as ContentFeedbackWidget } from "./containers/Feedback/ContentFeedbackWidget";

// Container Components - Card Items
export { default as ContactCard } from "./containers/Cards/Items/ContactCard";
export { default as IconCard } from "./containers/Cards/Items/IconCard";
export { default as OutlineCard } from "./containers/Cards/Items/OutlineCard";
export { default as PlaylistCard } from "./containers/Cards/Items/PlaylistCard";
export { default as PlaylistRecommend } from "./containers/Cards/Items/PlaylistRecommend";
export { default as PlaylistVideoCard } from "./containers/Cards/Items/PlaylistVideoCard";
export { default as PlaylistVideoTimeCard } from "./containers/Cards/Items/PlaylistVideoTimeCard";
export { default as PrimaryCard } from "./containers/Cards/Items/PrimaryCard";
export { default as PrimaryCardWithCTA } from "./containers/Cards/Items/PrimaryCardWithCTA";
export { default as ProgressRing } from "./containers/Cards/Items/ProgressRing";
export { default as StarRatingCard } from "./containers/Cards/Items/StarRatingCard";
export { default as TestimonialCard } from "./containers/Cards/Items/TestimonialCard";
export { default as WeTaughtAtCard } from "./containers/Cards/Items/WeTaughtAtCard";

// Container Components - Forms
export { default as CheckboxButtonContainer } from "./containers/Forms/CheckboxButtonContainer";
export { default as InputRadioContainer } from "./containers/Forms/InputRadioContainer";
export { default as RadioButtonContainer } from "./containers/Forms/RadioButtonContainer";
export { default as UploadFileInput } from "./containers/Forms/UploadFileInput";

// Container Components - Page
export { default as FAQSection } from "./common/FAQSection";
export { default as TailorYourJourney } from "./common/TailorYourJourney";
export { default as NotFound } from "./containers/Cards/NotFound";
export { default as CohortJourneyContainer } from "./containers/Page/Cohort/CohortJourneyContainer";
export { default as InterviewPrepSection } from "./containers/Page/Cohort/InterviewPrepSection";
export { default as PrevCohortProjects } from "./containers/Page/Cohort/PrevCohortProjects";
export { default as SessionDetailsSection } from "./containers/Page/Cohort/SessionDetailsSection";
export { default as CardSectionContainer } from "./containers/Page/common/CardSectionContainer";
export { default as DsaYatraLandingHero } from "./containers/Page/common/DsaYatraLandingHero";
export { default as FlexContainer } from "./containers/Page/common/FlexContainer";
export { default as GradientContainer } from "./containers/Page/common/GradientContainer";
export { default as GridContainer } from "./containers/Page/common/GridContainer";
export { default as HeaderLabel } from "./containers/Page/common/HeaderLabel";
export { default as LandingPageHero } from "./containers/Page/common/Hero";
export type {
  InteractiveRoadmapProps,
  RoadmapStatItem,
} from "./containers/Page/common/InteractiveRoadmap";
export { default as InteractiveRoadmap } from "./containers/Page/common/InteractiveRoadmap";
export { default as MobileNavbarLinksContainer } from "./containers/Page/common/MobileNavbarLinksContainer";
export { default as ModernLandingHero } from "./containers/Page/common/ModernLandingHero";
export { default as NavbarDropdownContainer } from "./containers/Page/common/NavbarDropdownContainer";
export { default as OnCampusLandingHero } from "./containers/Page/common/OnCampusLandingHero";
export { default as PageHeroMetaContainer } from "./containers/Page/common/PageHeroMetaContainer";
export { default as PlatformLandingHero } from "./containers/Page/common/PlatformLandingHero";
export { default as PopoverContainer } from "./containers/Page/common/PopoverContainer";
export { default as SectionHeaderContainer } from "./containers/Page/common/SectionHeaderContainer";
export { default as CourseHeroContainer } from "./containers/Page/Course/CourseHeroContainer";
export { default as SheetHeroContainer } from "./containers/Page/Interview-sheet/SheetHeroContainer";
export { default as SheetLandingPage } from "./containers/Page/Interview-sheet/SheetLandingPage";
export { default as AppShowcaseSections } from "./containers/Page/Landing/AppShowcaseSections";
export { default as CollegeEventsSection } from "./containers/Page/Landing/CollegeEventsSection";
export { default as Community } from "./containers/Page/Landing/Community";
export { default as MentorshipPlans } from "./containers/Page/Landing/MentorshipPlans";
export { default as SolarEcosystem } from "./containers/Page/Landing/SolarEcosystem";
export { default as OnboardingLayout } from "./containers/Page/Onboarding/OnboardingLayout";
export { default as OnboardingProgressBar } from "./containers/Page/Onboarding/OnboardingProgressBar";
export { default as StepNavigation } from "./containers/Page/Onboarding/StepNavigation";
export { default as StepOccupation } from "./containers/Page/Onboarding/StepOccupation";
export { default as StepPhoneNumber } from "./containers/Page/Onboarding/StepPhoneNumber";
export { default as StepUsage } from "./containers/Page/Onboarding/StepUsage";
export { default as StepUsername } from "./containers/Page/Onboarding/StepUsername";
export { default as OpenSourceStatsSection } from "./containers/Page/OpenSource/OpenSourceStatsSection";
export { default as RepositoryTabBar } from "./containers/Page/OpenSource/RepositoryTabBar";
export { default as EnhancedOnboarding } from "./containers/Page/PrepYatra/EnhancedOnboarding";
export { default as PricingPage } from "./containers/Page/PrepYatra/PricingPage";
export { default as ProjectHeroContainer } from "./containers/Page/Project/ProjectHeroContainer";
export { default as ResumeEvaluationSection } from "./containers/Page/UnSkilled/ResumeEvaluationSection";
export { default as WebinarHeroContainer } from "./containers/Page/Webinar/WebinarHeroContainer";
export { default as ExplorePlaylistContainer } from "./containers/Page/YouFocus/ExplorePlaylistContainer";
export { default as PlaylistContainer } from "./containers/Page/YouFocus/PlaylistContainer";
// Layout Components
/** @deprecated Use `GamificationProvider` and `useGamificationContext` from `@tbe/gamification` instead */
export {
  GamificationProvider,
  useGamificationContext,
} from "./common/GamificationDemo/GamificationProvider";
/** @deprecated Use `useGamifiedAction` from `@tbe/gamification` instead */
export { default as useGamifiedAction } from "./common/GamificationDemo/useGamifiedAction";
export * from "./dsayatra";
export {
  APP_DASHBOARD_SIDEBAR_BUTTON_CLASS,
  DSA_YATRA_SIDEBAR_MENU_BUTTON_CLASS,
  isDashboardSidebarLinkActive,
} from "./layout/appDashboardSidebarNav";
export { default as Footer } from "./layout/Footer";
export { default as LearningEnvironmentLayout } from "./layout/LearningEnvironmentLayout";
export { default as LearningNavbar } from "./layout/LearningNavbar";
export { default as Navbar } from "./layout/Navbar";
export { default as Layout } from "./layout/Page";
export { default as Section } from "./layout/Section";
export type {
  ArticleSchema,
  BreadcrumbItem,
  CourseSchema,
  FAQItem,
  SchemaType,
} from "./layout/SEO";
export { default as SEO } from "./layout/SEO";
export {
  getArticleSchema,
  getBreadcrumbSchema,
  getCourseSchema,
  getFAQSchema,
  getOrganizationSchema,
  getWebSiteSchema,
} from "./layout/SEO";
export { PageSEO, default as SEOWrapper } from "./layout/SEOWrapper";
export * from "./oncampus";
export * from "./prepyatra";
export * from "./resumeyatra";
export {
  SiteSearchPalette,
  SiteSearchProvider,
  SiteSearchTrigger,
  useSiteSearch,
  useSuppressSiteSearch,
} from "./siteSearch";
// Re-export selected UI primitives from prepyatra/ui with their original names
// Note: We do not re-export prepyatra `Button` to avoid clashing with existing common Button export.
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./prepyatra/ui/alert-dialog";
export { Badge } from "./prepyatra/ui/badge";
export { buttonVariants } from "./prepyatra/ui/button";
export {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./prepyatra/ui/card";
export { Input } from "./prepyatra/ui/input";
export { Label } from "./prepyatra/ui/label";
export { Progress } from "./prepyatra/ui/progress";
export { Sheet, SheetContent } from "./prepyatra/ui/sheet";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./prepyatra/ui/tabs";
export { Textarea } from "./prepyatra/ui/textarea";
export {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./prepyatra/ui/tooltip";

// Export all UI components from the main ui directory
export * from "./common/Icons/ExternalIcons";
export { PatternQuizBanner, PatternQuizPanel } from "./common/PatternQuiz";
export * from "./hallOfFame";
export type { PageHeaderProps } from "./layout/PageHeader";
export { default as PageHeader } from "./layout/PageHeader";
export { default as QuestionDetails } from "./layout/QuestionDetails";
export { default as QuestionSidebar } from "./layout/QuestionSidebar";
export * from "./profile";
export type { ReferralsHubProps } from "./referrals/ReferralsHub";
export { default as ReferralsHub } from "./referrals/ReferralsHub";
export { StepContent, StepContentUnavailable } from "./stepContent";
export * from "./techyatra";
export * from "./ui";
export * from "./visualizers";
