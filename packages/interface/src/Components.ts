import type { FeedbackType } from "@tbe/constants";
import type {
  CourseLanding,
  CourseThemeId,
  FeaturedCoupon,
  LandingCoupon,
  LandingCourse,
  LandingProject,
  LandingStat,
} from "@tbe/types";
import type {
  ChangeEvent,
  ElementType,
  HTMLInputTypeAttribute,
  MouseEventHandler,
  ReactNode,
  RefObject,
} from "react";

export interface LandingProjectsProps {
  projects: LandingProject[];
}
export interface LandingStoryProps {
  id: "why" | "who" | "outcomes" | "testimonials" | "faq";
  landing: CourseLanding;
}
export interface LandingStatProps {
  stat: LandingStat;
}
export interface LandingChartProps extends LandingStatProps {
  animateChart: boolean;
}
export interface LandingRootProps {
  theme: CourseThemeId;
  children: ReactNode;
}
export interface LandingHeroProps {
  title: string;
  tagline: string;
  heroImageUrl?: string;
  highlights: string[];
  children?: ReactNode;
}
export interface LandingImageProps {
  src: string;
  loading?: "lazy" | "eager";
}
export interface LandingOfferProps {
  price: number;
  compareAtPrice?: number | null;
  featuredCoupon?: LandingCoupon | null;
  children?: ReactNode;
}
export interface LandingActionsProps {
  course: LandingCourse;
  learnHref: string;
  loginHref?: string;
  loading: boolean;
  onEnroll: () => void;
}
export interface LandingCurriculumProps {
  course: LandingCourse;
  linkComponent?: ElementType;
  stepHref: (id: string) => string;
}

// Import these types from the api module to avoid duplication
import type {
  BaseInterviewSheetResponseProps,
  BaseShikshaCourseResponseProps,
  ExtendedCourseChapterModel,
  ExtendedInterviewSheetQuestionModel,
} from "./api";
// Import QuestionFrequencyType from the api module to avoid duplication
import type { QuestionFrequencyType } from "./api";
import type { QuestionDifficulty } from "./constants";
// Import CertificateType from the global module to avoid duplication
import type { CertificateType } from "./global";
// Import GetSEOMetaResponseType from the global module to avoid duplication
import type { GetSEOMetaResponseType } from "./global";
// Import TopNavbarLinkProps from the global module to avoid duplication
import type { TopNavbarLinkProps } from "./global";
// Import CohortRoadmapProps from the page module to avoid duplication
import type { CohortRoadmapProps } from "./page";

export interface SectionProps {
  children: ReactNode;
  className?: string;
  id?: string;
  isDev?: boolean;
}

export interface DelegatedInteractiveAnalyticsProps {
  /** Stable delegated id (`data-tbe-analytics-id`); surfaced as GA param `element_id`. */
  analyticsId?: string;
  /** Overrides inner-text label for delegated clicks (`data-tbe-analytics-label`). */
  analyticsLabel?: string;
  /** Attribute `data-tbe-surface` on this element so nearest ancestor wins in GA. */
  analyticsSurface?: string;
  /** When true, delegated `ui_click` is not emitted for this element. */
  suppressGlobalUiClick?: boolean;
  /**
   * When true, emits `data-tbe-analytics` so the delegated listener targets this element
   * (e.g. `div[role="button"]`). Ignore for native `button`, `input`, `a[href]`.
   */
  analyticsMarker?: boolean;
}

export interface LinkProps extends DelegatedInteractiveAnalyticsProps {
  "aria-label"?: string;
  children?: ReactNode;
  className?: string;
  href: string;
  target?: "_blank" | "";
  active?: boolean;
  scroll?: boolean;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

export interface TextProps {
  level: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span" | "label";
  children: ReactNode;
  variant?: "SUCCESS" | "ERROR";
  className?: string;
  textCenter?: boolean;
}

export interface ImageContainerProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  fullHeight?: boolean;
  fullWidth?: boolean;
}

export interface LogoProps {
  className?: string;
  isDark?: boolean;
}

export interface LinkButtonProps extends LinkProps {
  buttonProps: ButtonProps;
  href: string;
  className?: string;
  theme?: "dark" | "light";
  noLoader?: boolean;
}

type ButtonVariant =
  "OUTLINE" | "PRIMARY" | "SECONDARY" | "GHOST" | "SUCCESS" | "NEUTRAL";

export interface ButtonProps extends DelegatedInteractiveAnalyticsProps {
  variant: ButtonVariant;
  className?: string;
  text?: string;
  children?: React.ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  active?: boolean;
  isLoading?: boolean;
  animationClasses?: string;
  icon?: React.ReactNode;
  isFullWidth?: boolean;
  /**
   * Disables the button. Takes precedence over `active`, so a button that is
   * `active` but `disabled` is still non-interactive and rendered greyed out.
   * `isLoading` independently blocks interaction without changing the variant
   * styling.
   */
  disabled?: boolean;
  animationType?: "DEFAULT" | "BOUNCE" | "GLOW";
  size?: "SMALL" | "MEDIUM" | "LARGE";
  type?: "button" | "submit" | "reset";
}

export interface CopyButtonProps extends Omit<
  ButtonProps,
  "text" | "onClick" | "icon" | "variant"
> {
  /** Optional explicit value to copy. Defaults to the current page URL. */
  value?: string;
  text?: string;
  copiedText?: string;
  variant?: ButtonVariant;
  copiedClassName?: string;
  showIcon?: boolean;
  resetAfterMs?: number;
  onCopySuccess?: () => void;
  onCopyError?: (error: unknown) => void;
}

export interface PageLayoutProps {
  children: ReactNode;
}

export interface SectionHeaderProps {
  heading: string;
  focusText: string;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  className?: string;
  flexContainerProps?: FlexContainerProps;
  subtext?: string;
  theme?: "light" | "dark";
  textCenter?: boolean;
}

export interface CardSectionContainerProps {
  children: ReactNode;
  isWidthFull?: boolean;
  className?: string;
  gap?: string;
}

export interface GradientContainerProps {
  children: ReactNode;
  className?: string;
  backgroundColor?: string;
  childrenClassName?: string;
  theme?: "light" | "dark";
  /** When true, default hover scale on the container is not applied (e.g. dark cards use translate instead). */
  suppressHoverScale?: boolean;
}

export interface PrimaryCardProps {
  id?: string;
  image: string;
  imageAltText: string;
  title: string;
  content: string;
  borderColour?: 1 | 2 | 3 | 4 | 5 | 6;
  theme?: "light" | "dark";
}

export interface FlexContainerProps {
  children?: ReactNode;
  itemCenter?: boolean;
  justifyCenter?: boolean;
  className?: string;
  direction?: "row" | "col";
  wrap?: boolean;
  fullWidth?: boolean;
  id?: string;
  disabled?: boolean;
}

export interface TestimonialCardProps {
  id?: string;
  image: string;
  imageAltText: string;
  title: string;
  content: string;
  work: string;
}

export interface FooterLinkProps {
  id?: string;
  label: string;
  href: string;
  target?: "_blank";
}

export interface FooterLinksContainerProps {
  title: string;
  urls: FooterLinkProps[];
}

export interface GridContainerProps {
  children: ReactNode;
  className?: string;
}

export type GenerateSectionPathProps = {
  basePath: string;
  sectionID: string;
};

export interface SEOProps {
  seoMeta: GetSEOMetaResponseType;
}

export interface PillProps {
  text: string;
  variant: "PRIMARY" | "SECONDARY" | "GHOST";
  textStyleClasses?: string;
  containerClasses?: string;
  widthFull?: boolean;
}

export interface IconPillProps {
  iconPath: string;
  iconAltText: string;
  label: string;
  className?: string;
  backgroundColor?: string;
  labelColor?: string;
}

export interface WeTaughtAtCardProps {
  image: string;
  imageAltText: string;
}

export interface PopoverContainerProps {
  label: string;
  children: ReactNode;
  panelClasses?: string;
  isOpen: boolean;
  onToggle: () => void;
}

export interface ImageLinkProps {
  linkProps: LinkProps;
  imageProps: ImageContainerProps;
}

export interface SelectInputProps {
  list: any[];
  onChange: (value: string) => void;
  selectedItem: string;
  className?: string;
}

export interface InputFieldContainerProps {
  label: string;
  type: HTMLInputTypeAttribute;
  onChange: (value: string) => void;
  className?: string;
  value?: string;
  labelClass?: string;
  isOptional?: boolean;
}

export interface LoadingSpinnerProps {
  height?: number;
  width?: number;
  marginClass?: string;
  className?: string;
  borderColour?: string;
  fullPage?: boolean;
  label?: string;
}

export interface NavbarDropdownContainerProps {
  links: TopNavbarLinkProps[];
}

export interface MobileNavbarLinksContainerProps {
  title: string;
  links: TopNavbarLinkProps[];
  onLinkClick: () => void;
}

export interface PrimaryCardWithCTAProps {
  id: string;
  image: string;
  imageAltText: string;
  title: string;
  content: string;
  href: string;
  active?: boolean;
  ctaText?: string;
  borderColour?: 1 | 2 | 3 | 4 | 5 | 6;
  target?: "_blank";
  launchingOn?: string;
  isPremium?: boolean;
  roadmap?: string;
  isPurchased?: boolean;
  theme?: "light" | "dark";
}

export interface LandingPageHeroProps {
  sectionHeaderProps: SectionHeaderProps;
  primaryButton: ReactNode;
  secondaryButton?: ReactNode;
  backgroundImageUrl: string;
  heroText: string;
  theme?: "light" | "dark";
  eyebrow?: string;
}

interface BaseCardContainerProps {
  heading: string;
  focusText?: string;
  borderColour?: 1 | 2 | 3 | 4 | 5 | 6;
  subtext?: string;
  theme?: "light" | "dark";
}

export interface CardContainerAProps extends BaseCardContainerProps {
  cards: PrimaryCardProps[];
  subtext?: string;
}

export interface CardContainerBProps extends BaseCardContainerProps {
  cards: PrimaryCardWithCTAProps[];
  id?: string;
  sectionClassName?: string;
}

export interface RadioButtonOptionsProps {
  label: string;
  value: string;
}

export interface UserLevel {
  name: string;
  value: string;
  minPoints: number;
  level: number;
}

export interface InputRadioContainerProps {
  radioItems: RadioButtonOptionsProps[];
  onChange: (itemId: string) => void;
  selectedItemValue?: string;
  className?: string;
}

export interface CheckboxGroupProps {
  options: { label: string; value: string }[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
}

export interface RadioInputFieldProps extends RadioButtonOptionsProps {
  onChange: (itemId: string) => void;
  selected?: boolean;
  className?: string;
}

export interface ProjectHeroMetaContainerProps {
  subtitle: string;
  title: string;
  titleClassName?: string;
  theme?: "dark" | "light";
}

export interface ProjectHeroContainerProps {
  id: string;
  name: string;
  roadmap: string;
  difficultyLevel: string;
  isEnrolled?: boolean;
}

export interface LevelInfoProps {
  level: number;
  pointsNeeded: number;
  currentLevel: string;
  nextLevel: string;
}
export interface CourseHeroContainerProps {
  name: string;
  slug?: string;
  isEnrolled?: boolean;
  id: string;
  isPremium?: boolean;
  completedChapters?: number;
  totalChapters?: number;
  onEnrollSuccess?: () => void;
  startLearningHref?: string;
  /** Overrides the enroll button text, e.g. "Enroll free to preview" for a Paid Course. */
  enrollLabel?: string;
  hasFullAccess?: boolean;
  /** A Paid Course shows its price instead of the free-course copy. */
  price?: number | null;
  featuredCoupon?: FeaturedCoupon | null;
  compareAtPrice?: number | null;
}

export interface SheetHeroContainerProps {
  name: string;
  isEnrolled?: boolean;
  id: string;
  isPremium?: boolean;
  isPurchased?: boolean;
  redirectTo?: string;
  backHref?: string;
  backText?: string;
  trackType?: "course" | "sheet";
  theme?: "dark" | "light";
  onEnrollSuccess?: () => void;
  onCustomEnroll?: () => Promise<void> | void;
  /** Shows a Site Search icon beside the back link, for pages without a navbar. */
  showSiteSearch?: boolean;
}

export interface AccordionProps {
  title: string;
  children: ReactNode;
  open?: boolean;
}

export interface AccordionLinkItemProps {
  label: string;
  href: string;
  className?: string;
  isCompleted?: boolean;
  isActive: boolean;
  onClick?: MouseEventHandler<HTMLDivElement>;
}

export interface MDXContentProps {
  mdxSource: string;
}

export interface LoginWithGoogleBtnProps {
  text?: string;
}

export interface ChapterLinkProps {
  href: string;
  chapterId: string;
  name: string;
  content: string;
  isCompleted: boolean;
  currentChapterId: string;
  handleChapterClick: (content: string, chapterId: string) => void;
  /** Blocks navigation entirely (e.g. not enrolled). */
  isLocked?: boolean;
  /** A Locked Step: shows a lock but still opens, so the learner sees how to unlock it. */
  isStepLocked?: boolean;
  isFreePreview?: boolean;
}

export interface QuestionLinkProps {
  href: string;
  questionId: string;
  title: string;
  question: string;
  isCompleted: boolean;
  isLocked?: boolean;
  currentQuestionId: string;
  handleQuestionClick: (question: string, questionId: string) => void;
  frequency: QuestionFrequencyType;
  theme?: "light" | "dark";
  isStarred?: boolean;
}

export interface MDXRendererProps {
  mdxSource: string;
  actions?: ReactNode[];
  theme?: "light" | "dark";
}

export interface AlertProps {
  message: string;
  type: "SUCCESS" | "ERROR" | "INFO";
  className?: string;
}

export interface LinerProgressBarProps {
  totalChapters: number;
  completedChapters: number;
}

export interface LearningSidebarPanelProps {
  title: string;
  totalItems: number;
  completedItems: number;
  children?: ReactNode;
  theme?: "dark" | "light";
  onClose?: () => void;
  /** GA delegated `surface` for chapter/question lists inside the panel (default `learning_sidebar`). */
  analyticsSurface?: string;
}

export interface LearningSidebarListProps<T = any> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey?: (item: T, index: number) => string | number;
  className?: string;
}

export interface LearningQuestionListProps {
  questions: ExtendedInterviewSheetQuestionModel[];
  currentQuestionId: string;
  isLocked?: boolean;
  href: string;
  onQuestionSelect: (questionMeta: string, questionId: string) => void;
  theme?: "light" | "dark";
}

export interface LearningChapterListProps {
  chapters: ExtendedCourseChapterModel[];
  currentChapterId: string;
  isLocked?: boolean;
  /** Shared destination for every chapter, or a per-chapter destination resolver. */
  href:
    string | ((chapter: ExtendedCourseChapterModel, index: number) => string);
  onChapterSelect: (content: string, chapterId: string) => void;
  includeIndex?: boolean;
  className?: string;
  /** Steps whose content this learner can't open yet. */
  lockedChapterIds?: string[];
  /** Free Preview steps, badged so learners know they can read them before buying. */
  previewChapterIds?: string[];
}

export interface CoursePriceTagProps {
  featuredCoupon?: FeaturedCoupon | null;
  /** Whole rupees. Missing or 0 means a Free Course. */
  price?: number | null;
  /** Crossed-out original price, whole rupees. */
  compareAtPrice?: number | null;
  className?: string;
}

export interface CourseOfferProps extends CoursePriceTagProps {
  checkout?: { courseId: string; nextHref: string };
  /** Inherit the Course Theme's text colours and align to the start, for the landing page. */
  themed?: boolean;
}

export interface LockedStepCardProps {
  featuredCoupon?: FeaturedCoupon | null;
  courseId: string;
  stepName?: string;
  price?: number | null;
  compareAtPrice?: number | null;
  /** Where checkout returns the learner after paying: this step's learn URL. */
  nextHref: string;
  theme?: "light" | "dark";
}

export interface CertificateBannerProps {
  backgroundColor: string;
  heading: string;
  subtext: string;
  icon: ElementType;
  isLocked: boolean;
  onClick?: () => void;
}

export interface CertificateContentProps {
  userName: string;
  courseName: string;
  date: string;
  type: CertificateType;
  certificateRef: RefObject<HTMLDivElement>;
}

export interface BackgroundImageProps {
  bannerImageUrl: string;
  classNames?: string;
}

export interface BannerProps {
  title: string;
  description: string;
  buttonText: string;
  buttonLink: string;
  imageSrc: string;
  variant?: "VARIANT_A" | "VARIANT_B" | "VARIANT_C";
}

export interface ActionBannerProps {
  backgroundColor: string;
  heading: string;
  subtext: string;
  icon: React.ElementType;
  isLocked: boolean;
  onClick: () => void;
}

export interface ModalProps {
  isOpen: boolean;
  closeModal: () => void;
  title: string;
  children: ReactNode;
}

export interface CertificateModalProps {
  isOpen: boolean;
  closeModal: () => void;
  userName: string;
  userEmail: string;
  onGenerateCertificate: (certificateName: string) => Promise<void>;
  errorMessage?: string | null;
}

export interface ToggleButtonProps {
  options: string[];
  activeColor: string;
  inactiveColor: string;
  onToggle: (activeOption: string) => void;
  textColors?: string[];
}

export interface PlaylistCardProps {
  title: string;
  description: string;
  thumbnail: string;
  isStartedLearningFromPlaylist?: boolean;
  videoId?: string;
}

export interface PrimaryLongCardProps {
  image: string;
  imageAltText: string;
  title: string;
  content: string;
  href?: string;
  active?: boolean;
  borderColour?: 1 | 2 | 3 | 4 | 5 | 6;
  target?: "_blank";
  launchingOn?: string;
}

export interface PlaylistVideoCardProps {
  title: string;
  image: string;
  imageAltText: string;
  href?: string;
  onClick?: () => void;
}
interface Video {
  title: string;
  thumbnail: string;
  videoId: string;
}

export interface PlaylistVideoTimeCard {
  usertime: number;
  userId: string;
  playlistId: string;
}

export interface PlaylistCantainerCardProps {
  id: string;
  playlistName: string;
  description: string;
  thumbnail: string;
  videos: Video[];
  learningTime?: number;
  isRecommended?: boolean;
  playlistId?: string;
}

export interface MentorshipCardProps {
  heading: string;
  description: string;
  link: string;
}

export interface TopmateServiceCardProps {
  id: string;
  title: string;
  description: string;
  rating?: number;
  isPopular?: boolean;
  icon?: string;
  sessionDuration: string;
  sessionType: string;
  originalPrice: number;
  currentPrice: number;
  topmateLink: string;
  category: "mentorship" | "ebooks" | "events" | "templates" | "bootcamps";
}

export interface CarouselProps {
  items: any[];
  renderItem: (item: any) => ReactNode;
}

export interface IconCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  className?: string;
  bgColor?: string;
  index?: number;
}

export interface HeaderLabelProps {
  label: string;
  className?: string;
}

export interface PlaylistRecommendProps {
  playlistId: string;
  userId: string;
  recommend?: boolean;
}

export interface ToastProps {
  message: string;
  type?: "success" | "error" | "info" | "warning";
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  duration?: number;
  onClose?: () => void;
}

export interface RadioButtonProps {
  label: string;
  value: string;
  isSelected: boolean;
  onClick: () => void;
}

export interface CheckboxButtonProps {
  label: string;
  value: string;
  isSelected: boolean;
  onClick: () => void;
}

export interface RadioGroupProps {
  options: RadioButtonOptionsProps[];
  selectedValue: string | null;
  onChange: (value: string) => void;
}

export interface PlaylistSkillCardProps {
  _id: string;
  thumbnail: string;
  playlistName: string;
  referrerBy: number;
  videos?: Video[];
  noOfVideos: number;
}

export interface ExploreCantainerCardProps {
  heading: string;
  focusText: string;
  subtext: string;
  isCenterAligned?: boolean;
}

export interface FloatingActionButtonProps {
  icon: React.ReactNode;
  onClick: () => void;
  className?: string;
}

export interface TabProps {
  tabLabels: string[];
  tabPanels: React.ReactNode[];
  vertical?: boolean;
}

export interface ProgressRingProps {
  progress: number;
  point: number;
  theme?: "light" | "dark";
}

export interface LevelProgressCardProps {
  points: number;
  currentLevel: number;
  currentLevelName: string;
  nextLevelName?: string;
  pointsLeftToNextLevel: number;
  percentageProgress: number;
  theme?: "light" | "dark";
}

export interface LoginRedirectButtonProps {
  text?: string;
  className?: string;
}

export interface OnboardingLayoutProps {
  children: ReactNode;
}

export interface OnboardingProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export interface StepNavigationProps {
  currentStep: number;
  isValid: boolean;
  isLastStep: boolean;
  onNext: () => void;
  onSubmit: () => void;
  onBack: () => void;
  isLoading?: boolean;
}

export interface StepOccupationProps {
  value: string;
  onChange: (value: string) => void;
}

export interface StepPhoneNumberProps {
  countryCode: string;
  phoneNumber: string;
  onChangeCode: (code: string) => void;
  onChangeNumber: (number: string) => void;
}

export interface StepUsageProps {
  selected: string[];
  onChange: (updated: string[]) => void;
}

export type StepUsernameProps = {
  userName: string;
  onChange: (value: string) => void;
  setIsUsernameAvailable: (value: boolean) => void;
};

export interface CohortJourneySectionProps {
  weeks: CohortRoadmapProps[];
}

export interface StarRatingCardProps {
  rating: number;
  onClick: (value: number) => void;
}

export interface FeedbackPopupProps {
  type: FeedbackType;
  refId?: string;
  position?: "bottom-right" | "bottom-center";
  onSubmit?: () => void;
}
export interface UploadFileInputProps {
  label?: string;
  file?: File | null;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  accept?: "*" | "pdf";
  className?: string;
  placeholder?: string;
}

export interface CircularProgressBarProps {
  percentage: number;
  color?: string;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
  bg?: string;
  className?: string;
}

export interface ResumeEvaluationSectionProps {
  title: string;
  subtitle?: string;
  items: {
    skill?: string;
    name?: string;
    percentage: number;
    frequency?: number;
    count?: number;
    jobCount?: number; // New field from API
  }[];
  colorScheme: {
    text: string;
    ring: string;
    bg: string;
  };
}

// Generic product interface for PaymentCard
export interface BaseProductProps {
  _id: string;
  name: string;
  description?: string;
  price?: number;
  features?: string[];
  isPremium?: boolean;
  isEnrolled?: boolean;
  [key: string]: any;
}

export interface ResumeEvaluationData {
  resumeScore: number;
  skillsMatched: number;
  skillsMissing: number;
  remoteJobs: number;
  jobsAnalyzed: number;
  matchingSkills: {
    skill: string;
    percentage: number;
    jobCount: number;
  }[];
  missingSkills: {
    skill: string;
    percentage: number;
    jobCount: number;
  }[];
  companyTypeDistribution: {
    type: string;
    percentage: number;
    jobCount: number;
  }[];
}

export interface PaymentCardProps {
  course:
    | BaseShikshaCourseResponseProps
    | BaseInterviewSheetResponseProps
    | BaseProductProps;
  onClose: () => void;
  productType: string;
}

export interface RepositoryTabBarProps {
  repositories: Array<{
    repo: string;
    name: string;
    url: string;
    description: string;
    language: string;
  }>;
  activeRepository: {
    repo: string;
    name: string;
    url: string;
    description: string;
    language: string;
  };
  onRepositoryChange: (repository: {
    repo: string;
    name: string;
    url: string;
    description: string;
    language: string;
  }) => void;
}

export interface StarButtonProps {
  isStarred: boolean;
  onToggle: () => void;
  isLoading?: boolean;
  className?: string;
  label?: string;
}

export interface LoginCardNewProps {
  variant?:
    | "default"
    | "platform"
    | "prepyatra"
    | "quizes"
    | "resume-yatra"
    | "oncampus"
    | "dsayatra";
  customRedirectPath?: string;
  theme?: "light" | "dark";
}

export interface PrepLog {
  _id: string;
  title: string;
  description?: string;
  timeSpent: number;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  userName: string;
  email?: string;
  createdAt: string;
  linkedInUrl?: string;
  image?: string;
  githubUrl?: string;
  leetCodeUrl?: string;
  codeforcesUrl?: string;
  location?: string;
  headline?: string;
  aboutMe?: string;
  userSkills?: string[];
  userSkillsLastUpdated?: string;
  occupation?: string;
  /** Stored from platform onboarding / profile */
  contactNo?: string;
  portfolioUrl?: string;
  purpose?: string[];
  prepYatra?: {
    goal?: string;
    experienceLevel?: string;
    workDomain?: string;
    pyOnboarded?: boolean;
    targetCompanies?: string[];
    preferences?: {
      interviewCategories?: string[];
      focusAreas?: string[];
    };
  };
  dsaYatra?: {
    target?: string;
    timeline?: string;
    experienceLevel?: string;
    preferredLanguage?: string;
    companies?: string[];
    targetTopics?: string[];
    dyOnboarded?: boolean;
  };
  oncampus?: {
    onboardingCompleted?: boolean;
    experienceLevel?: string;
    duration?: string;
    offCampus?: boolean;
  };
  resumeYatra?: {
    ryOnboarded?: boolean;
    experienceBand?: string;
  };
  techYatra?: {
    tyOnboarded?: boolean;
    focus?: string;
  };
}

export interface DsaQuestion {
  name: string;
  difficultyLevel: QuestionDifficulty;
  id?: string | number;
  /** MongoDB id when populated from API */
  _id?: string;
  answer?: string;
  resources?: {
    youtubeURL?: string;
    leetcodeURL?: string;
    blogURL?: string;
  };
  domain?: string[];
  companyType?: string[];
  topics?: string[];
  examples?: {
    _id?: string;
    inputText: string;
    outputText: string;
    explanation?: string;
    image?: string;
  }[];
  constraints?: string[];
  notes?: string;
  _priorityScore?: number;
  isRealWorldProblem?: boolean;
  visualizerId?: string;
  /** Whether this question is locked behind a paywall (freemium gating) */
  isLocked?: boolean;
  sections?: {
    first_principles?: {
      paragraphs: string[];
      key_observation: string;
    };
    constraints?: {
      constraint: string;
      plain_meaning: string;
      implication: string;
    }[];
    examples?: {
      label: string;
      input: string;
      output: string;
      explanation: string;
      step_by_step: string[] | null;
    }[];
    ways_to_solve?: {
      approach_number: number;
      name: string;
      description: string;
      time_complexity: string;
      time_reason: string;
      space_complexity: string;
      space_reason: string;
      verdict: "too_slow" | "acceptable" | "optimal";
      verdict_label: string;
    }[];
    how_to_approach?: {
      steps: {
        step_number: number;
        heading: string;
        body: string;
      }[];
    };
    pseudo_code?: {
      code: string;
      annotations: {
        line_reference: string;
        note: string;
      }[];
    };
    working_code?: {
      default_language: string;
      languages: Record<string, { code: string }>;
    };
    common_mistakes?: {
      mistake_number: number;
      title: string;
      wrong_code: string;
      explanation: string;
      fix: string;
    }[];
  };
}

/** Single row in a checklist-style question sidebar (DSA, interview prep, etc.) */
export interface QuestionRowProps {
  name: string;
  isSelected?: boolean;
  isCompleted?: boolean;
  isRecommended?: boolean;
  hasNotes?: boolean;
  isRealWorldProblem?: boolean;
  /** Override badge text when `isRealWorldProblem` is true */
  realWorldBadgeLabel?: string;
  /** Indicates a freemium-locked question (paid content) */
  isLocked?: boolean;
  /** Indicates an interactive visualizer is available for this question */
  hasVisualizer?: boolean;
  className?: string;
  onClick?: () => void;
  onToggleComplete?: (e: React.MouseEvent) => void;
}

/**
 * Difficulty-grouped checklist: maps arbitrary items to {@link QuestionRow} via `resolveRow`.
 */
export interface DifficultyQuestionListProps<T = unknown> {
  items: readonly T[];
  getDifficulty: (item: T) => string | undefined;
  getItemKey: (item: T) => string | number;
  resolveRow: (
    item: T,
  ) => Omit<QuestionRowProps, "onClick" | "onToggleComplete">;
  onItemClick?: (item: T) => void;
  onToggleItemComplete?: (item: T, itemKey: string) => void;
  emptyMessage?: string;
  className?: string;
  initialExpandedGroups?: Record<string, boolean>;
  difficultyOrder?: Readonly<Record<string, number>>;
  difficultyLabels?: Readonly<Record<string, { label: string; color: string }>>;
  fallbackDifficulty?: string;
  defaultGroupExpanded?: boolean;
  /** Per-item lock state for freemium-gated questions */
  lockedItemKeys?: ReadonlySet<string>;
}

export interface QuestionDetailProps {
  question: DsaQuestion | null;
  onNoteSaveSuccess?: (note: string) => void;
}

export interface ExampleCardProps {
  index: number;
  inputText: string;
  outputText: string;
  explanation?: string;
  image?: string;
}

export interface FirstPrinciplesSectionProps {
  paragraphs: string[];
  keyObservation: string;
}

export interface ConstraintsSectionProps {
  constraints: {
    constraint: string;
    plainMeaning: string;
    implication: string;
  }[];
}

export interface EnhancedExamplesSectionProps {
  examples: {
    label: string;
    input: string;
    output: string;
    explanation: string;
    stepByStep: string[] | null;
  }[];
}

export interface WaysToSolveSectionProps {
  approaches: {
    approachNumber: number;
    name: string;
    description: string;
    timeComplexity: string;
    timeReason: string;
    spaceComplexity: string;
    spaceReason: string;
    verdict: "too_slow" | "acceptable" | "optimal";
    verdictLabel: string;
  }[];
}

export interface HowToApproachSectionProps {
  steps: {
    stepNumber: number;
    heading: string;
    body: string;
  }[];
}

export interface PseudoCodeSectionProps {
  code: string;
  annotations: {
    lineReference: string;
    note: string;
  }[];
}

export interface WorkingCodeSectionProps {
  defaultLanguage: string;
  languages: Record<string, { code: string }>;
}

export interface CommonMistakesSectionProps {
  mistakes: {
    mistakeNumber: number;
    title: string;
    wrongCode: string;
    explanation: string;
    fix: string;
  }[];
}

export interface RoadmapNode {
  id: string;
  name: string;
  total: number;
  solved: number;
  isLocked: boolean;
  explanation: string;
  difficulty: number;
}

import type {
  CodeContributor,
  PatternQuizResult,
  PublicSuccessStory,
  StudyGuideConfig,
  StudyGuideDivider,
  StudyGuideModel,
  StudyGuideNavItem,
  StudyGuideNavProps,
  StudyGuideReaderProps,
  StudyGuideSection,
  TbeAppId,
} from "@tbe/types";

export type {
  StudyGuideConfig,
  StudyGuideDivider,
  StudyGuideModel,
  StudyGuideNavItem,
  StudyGuideNavProps,
  StudyGuideReaderProps,
  StudyGuideSection,
};

export interface TailorYourJourneyFeature {
  label: string;
  description: string;
}

export interface TailorYourJourneyProps {
  heading: string;
  highlightText: string;
  description: string;
  features: TailorYourJourneyFeature[];
  /** When `"placeholder"`, renders a black image slot (add real assets later). */
  imageVariant?: "src" | "placeholder";
  imageSrc: string;
  imageAlt: string;
}

export interface PatternQuizPanelProps {
  questionsPerRound?: number;
  className?: string;
  onComplete?: (result: PatternQuizResult) => void;
}

export interface PatternQuizBannerProps {
  onStart?: () => void;
  className?: string;
  compact?: boolean;
}

// ================================
// Hall of Fame
// ================================

export interface StorytellerAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: "SM" | "MD";
  className?: string;
}

export interface SuccessStoryCardProps {
  story: PublicSuccessStory;
}

export interface CodeContributorsGridProps {
  contributors: CodeContributor[];
  /** How many show before "Show all". */
  previewCount?: number;
}

// ── Site Search ──

export type SiteSearchOpenSource = "trigger" | "shortcut";

export interface SiteSearchProviderProps {
  /** App the provider is mounted in; results from other apps open on their origin. */
  app: TbeAppId;
  /** Current route pattern or path (e.g. Next's `router.pathname`). */
  pathname?: string;
  /** Routes where search is unavailable; a trailing `*` matches the prefix (e.g. `/quizzes/quiz/*`). */
  excludedPaths?: readonly string[];
  /** Client-side navigation for same-app results (e.g. `router.push`); defaults to a full page load. */
  onNavigate?: (href: string) => void;
  /** Palette theme: "page" follows the page's `dark` class; "dark" is for always-dark apps that don't set it. */
  theme?: SiteSearchPaletteTheme;
  children: ReactNode;
}

export type SiteSearchPaletteTheme = "page" | "dark";

export interface SiteSearchTriggerProps {
  variant?: "BAR" | "ICON";
  theme?: "light" | "dark";
  /** BAR placeholder text; narrow placements (e.g. sidebars) pass a shorter one. */
  label?: string;
  className?: string;
}

export interface SiteSearchPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: TbeAppId;
  onNavigate?: (href: string) => void;
  theme?: SiteSearchPaletteTheme;
}
