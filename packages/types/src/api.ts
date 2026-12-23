/**
 * API Types & Request/Response Interfaces
 *
 * All API-related types including request payloads, response types,
 * and API method definitions used across TBE platform apps.
 */

import type {
  CertificateType,
  CompanyDetails,
  CompanyType,
  CouponDiscount,
  CouponDiscountType,
  CourseChapterModel,
  CourseModel,
  CourseStatusType,
  DifficultyType,
  GoalType,
  InterestEventType,
  InterviewCategoryType as InterviewCategoryTypeImport,
  InterviewSheetModel,
  InterviewSheetQuestionModel,
  NotificationType,
  PlatformUsageType,
  PlaylistModel,
  ProjectChapter,
  ProjectDocumentModel,
  QuestionFrequencyType,
  RoadmapsType,
  SkillsType,
  SubscriptionType,
  UserRoleType,
  WebinarEnrolledUsersProps,
  WorkDomainType,
} from "./database";

// ================================
// CORE API TYPES
// ================================

export type APIMethodTypes = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ContentOrderType =
  "course-chapters" | "interview-questions" | "project-sections";

export interface ContentOrderRequest {
  contentType: ContentOrderType;
  parentId: string;
  previousIds: string[];
  orderedIds: string[];
}

export interface APIMakeRequestProps {
  method?: APIMethodTypes;
  url: string;
  headers?: { [key: string]: string };
  body?: any;
  timeout?: number;
  baseURL?: string;
}

export interface ClientAPIResponseProps {
  status: boolean;
  data?: any;
}

export interface APIResponseProps extends ClientAPIResponseProps {
  message?: string;
  error?: any;
  statusCode?: number;
}

export interface ClientAPIResponse {
  status: boolean;
  data?: any;
}

export interface APIResponseType extends ClientAPIResponse {
  message?: string;
  error?: any;
  details?: any;
  /** Points/rank outcome of a server-awarded action, for the celebration toast. */
  gamification?: unknown;
}

export interface ApiHookResultProps {
  data: any | undefined;
  isSuccess: boolean;
  loading: boolean;
  error: any;
  makeRequest: (params: APIMakeRequestProps) => Promise<void>;
}

export type DatabaseQueryResponseType = {
  data?: any;
  error?: any;
  details?: any;
};

export interface DsaTopicSummaryRow {
  topic: string;
  count: number;
  solved: number;
  accessibleCount: number;
  accessibleSolved: number;
}

// ================================
// PROJECT API TYPES
// ================================

export interface AddProjectRequestPayloadProps {
  name: string;
  slug: string;
  description: string;
  coverImageURL: string;
  requiredSkills: SkillsType[];
  roadmap: RoadmapsType;
  difficultyLevel: DifficultyType;
}

export interface AddSectionRequestPayloadProps {
  toObject: any;
  sectionId: string;
  sectionName: string;
  chapters: ProjectChapter[];
}

export interface AddChapterRequestPayloadProps {
  toObject: any;
  chapterId: string;
  chapterName: string;
  content: string;
  isOptional?: boolean;
  isCompleted: boolean;
}

export interface UpdateSectionRequestPayloadProps {
  projectId: string;
  sectionId: string;
  updatedSectionName: string;
}

// Backward-compatibility alias for misspelled import in some apps
export type UpateSectionRequestPayloadProps = UpdateSectionRequestPayloadProps;

export interface DeleteSectionRequestPayloadProps {
  projectId: string;
  sectionId: string;
}

export interface UpdateProjectRequestPayloadProps {
  updatedData: {
    name?: string;
    meta?: string;
    description?: string;
    coverImageURL?: string;
    requiredSkills?: SkillsType[];
    roadmap?: RoadmapsType;
    difficultyLevel?: DifficultyType;
  };
  projectId: string;
}

export interface UpdateChapterRequestPayloadProps {
  updatedChapterName: string;
  updatedChapterContent: string;
  updatedIsOptional: boolean;
}

export interface UpdateChapterDBRequestProps extends UpdateChapterRequestPayloadProps {
  projectId: string;
  sectionId: string;
  chapterId: string;
}

export interface ProjectEnrollmentRequestProps {
  projectId: string;
  userId: string;
}

export interface EnrollProjectInDBRequestProps {
  userId: string;
  projectId: string;
}

export interface UpdateUserChapterInProjectRequestProps {
  userId: string;
  projectId: string;
  sectionId: string;
  chapterId: string;
  isCompleted: boolean;
}

export interface ProjectPickedPageProps extends Partial<ProjectDocumentModel> {
  isEnrolled: boolean;
}

// ================================
// COURSE API TYPES
// ================================

export interface AddCourseRequestPayloadProps {
  title: string;
  description: string;
  coverImageURL: string;
  liveOn: string;
  slug: string;
  meta?: string;
  roadmap: RoadmapsType;
  isPremium?: boolean;
  price?: number;
  features?: string[];
}

export interface UpdateCourseRequestPayloadProps {
  updatedData: {
    title?: string;
    description?: string;
    coverImageURL?: string;
    meta?: string;
    price?: number;
    isPremium?: boolean;
    features?: string[];
  };
  courseId: string;
}

export interface AddChapterToCourseRequestProps {
  key: string;
  name: string;
  content: string;
  isOptional?: boolean;
}

export interface UpdateChapterInCourseRequestProps {
  name?: string;
  content?: string;
  isOptional?: boolean;
}

export interface CourseEnrollmentRequestProps {
  courseId: string;
  userId: string;
}

export interface EnrollCourseInDBRequestProps {
  userId: string;
  courseId: string;
}

export interface UpdateUserChapterInCourseRequestProps {
  userId: string;
  courseId: string;
  chapterId: string;
  isCompleted: boolean;
}

export interface CourseProgress {
  completedRequired: number;
  totalRequired: number;
  projectsBuilt: number;
  projectsTotal: number;
}

export interface CourseLearner {
  userId: string;
  name: string;
  email: string;
  enrolledAt: string | null;
  fullAccessReason: "PURCHASE" | "ENROLLED_WHILE_FREE" | "FREE_COURSE" | null;
  progress: CourseProgress;
  projects: {
    stepId: string;
    name: string;
    submission?: import("./database").ProjectSubmission<string>;
  }[];
}

export interface SubmitMiniProjectRequest {
  courseId: string;
  stepId: string;
  repoUrl: string;
  liveUrl?: string;
}

export interface ExtendedCourseChapterModel extends CourseChapterModel {
  submission?: import("./database").ProjectSubmission<string>;
  isCompleted: boolean; // Add `isCompleted` flag
}

export interface FeaturedCoupon extends CouponDiscount {
  code: string;
  discountType: CouponDiscountType;
  finalAmount: number;
  expiresAt?: string;
}

export interface LandingStep {
  _id: string;
  name: string;
  key?: string;
  type?: "CHAPTER" | "MINI_PROJECT";
  isOptional?: boolean;
  isFreePreview?: boolean;
  durationMinutes?: number;
  isCompleted?: boolean;
}

export type LandingCoupon = FeaturedCoupon;

export interface LandingProject {
  _id: string;
  title: string;
  afterChapter: number;
  durationMinutes?: number;
  isOptional: boolean;
}

export interface LandingCourse extends Pick<
  CourseModel,
  "_id" | "slug" | "theme" | "landing" | "contentVersion"
> {
  isPaid?: boolean;
  isEnrolled?: boolean;
  name: string;
  description?: string;
  coverImageURL?: string;
  price?: number | null;
  compareAtPrice?: number | null;
  chapters: LandingStep[];
  access: {
    fullAccessReason?: string | null;
    isEnrolled: boolean;
    hasFullAccess: boolean;
    isPaid: boolean;
    lockedStepIds: string[];
  };
  featuredCoupon?: LandingCoupon | null;
}

export interface BaseShikshaCourseResponseProps extends Partial<CourseModel> {
  featuredCoupon?: FeaturedCoupon | null;
  title?: string;
  isEnrolled?: boolean;
  chapters?: ExtendedCourseChapterModel[];
  isPremium?: boolean;
  isCompleted?: boolean;
  certificateId?: string;
  _id: string;
  status?: CourseStatusType;
  progress?: {
    completed: number;
    total: number;
    percentage: number;
  };
}

// ================================
// INTERVIEW SHEET API TYPES
// ================================

export interface AddInterviewSheetRequestPayloadProps {
  title: string;
  description: string;
  coverImageURL: string;
  liveOn: string;
  slug: string;
  meta?: string;
  roadmap: RoadmapsType;
  isPremium?: boolean;
  price?: number;
  features?: string[];
}

export interface UpdateInterviewSheetRequestPayloadProps {
  sheetId: string;
  updatedData: Partial<AddInterviewSheetRequestPayloadProps>;
}

export interface AddInterviewQuestionRequestPayloadProps {
  title: string;
  question: string;
  answer: string;
  frequency: QuestionFrequencyType;
}

export interface SheetEnrollmentRequestProps {
  sheetId: string;
  userId: string;
}

export interface ExtendedInterviewSheetQuestionModel extends InterviewSheetQuestionModel {
  isCompleted: boolean; // Add `isCompleted` flag
  isStarred?: boolean;
}

export interface BaseInterviewSheetResponseProps extends Partial<InterviewSheetModel> {
  _id: string;
  isEnrolled?: boolean;
  questions?: ExtendedInterviewSheetQuestionModel[];
  isPremium?: boolean;
  price?: number;
  features?: string[];
}

export interface MarkQuestionCompletedRequestProps {
  userId: string;
  sheetId: string;
  questionId: string;
  isCompleted: boolean;
}

export interface MarkQuestionStarredRequestProps {
  userId: string;
  sheetId: string;
  questionId: string;
  isStarred: boolean;
}

export interface GetAllQuestionsRequestProps {
  userId: string;
}

export interface UpdateCompanyTypePayload {
  questionIds: string[];
  companyTypes: CompanyType[];
}

// ================================
// USER API TYPES
// ================================

export interface CreateUserRequestPayloadProps {
  name: string;
  email: string;
  image?: string;
  provider: string;
  providerAccountId?: string;
}

export interface AddOnboardingPayloadProps {
  userId: string;
  userName: string;
  occupation: UserRoleType;
  purpose: PlatformUsageType[];
  contactNo: string;
  from?: string;
}

export interface AddPrepYatraOnboardingPayloadProps {
  userId: string;
  linkedInUrl: string;
  workDomain: WorkDomainType;
  from?: string;
}

export interface PrepYatraOnboardingPayload {
  userId: string;
  name: string;
  username: string;
  experienceLevel: string;
  workDomain: WorkDomainType;
  linkedInUrl?: string;
  githubUrl?: string;
  leetCodeUrl?: string;
  goal: GoalType;
  targetCompanies: CompanyType[];
  preferredCategories: InterviewCategoryTypeImport[];
  occupation?: UserRoleType | string;
  purpose?: PlatformUsageType[] | string[];
}

// ================================
// WEBINAR API TYPES
// ================================

export interface AddWebinarRequestPayloadProps {
  slug: string;
  name: string;
  description: string;
  isFree: boolean;
  about: string[];
  learnings: string[];
  host: {
    name: string;
    imageUrl: string;
    role: string;
    about: string[];
    linkedInUrl: string;
  };
  registrationUrl: string;
  dateAndTime: string;
  enrolledUsersList: WebinarEnrolledUsersProps[];
}

export interface UpdateEnrolledUsersRequestPayloadProps extends Partial<AddWebinarRequestPayloadProps> {
  users: WebinarEnrolledUsersProps[];
}

// ================================
// CERTIFICATE API TYPES
// ================================

export interface AddCertificateRequestPayloadProps {
  type: CertificateType;
  userName: string;
  userId: string;
  date: string;
  programName: string;
  programId: string;
}

// ================================
// NOTIFICATION API TYPES
// ================================

export interface AddNotificationRequestPayloadProps {
  type: NotificationType;
  text: string;
  isHTML?: boolean;
  link?: string;
  isExternalLink?: boolean;
}

export interface UpdateNotificationRequestPayloadProps {
  notificationId: string;
  updatedNotification: Partial<AddNotificationRequestPayloadProps>;
}

// ================================
// JOB API TYPES
// ================================

export interface AddJobRequestPayloadProps {
  job_id: string;
  job_title: string;
  job_description: string;
  company: CompanyDetails;
  skills: string[];
  role: string[];
  location: string[];
  experience?: {
    min: number;
    max: number;
  };
  jobUrl: string;
  salary?: {
    min: string;
    max: string;
  };
  isInternship?: boolean;
  platform: string;
}

export interface UnSkilledEvaluationRequestBody {
  skills: string[];
  domains: string[];
  experience: {
    min: number;
    max: number;
  };
}

// ================================
// PLAYLIST API TYPES
// ================================

export interface UserPlaylistResponseProps extends PlaylistModel {
  _id: string;
  userId: string;
  isPublic: boolean;
  isRecommended: boolean;
  learningTime: number;
}

export interface PlaylistRecommendProps {
  playlistId: string;
  userId: string;
  recommend?: boolean;
}

// ================================
// FEEDBACK API TYPES
// ================================

export interface AddFeedbackRequestProps {
  rating: number;
  type: string;
  ref: string;
  userId: string;
}

export interface UpdateFeedbackRequestProps {
  feedbackId: string;
  userId: string;
  feedback: string;
}

// ================================
// PAYMENT API TYPES
// ================================

export interface AddPaymentToDBRequestPayloadProps {
  userId: string;
  productId: string;
  productType: string;
  amount: number;
  orderId: string;
  paymentLink: string;
  appliedCoupon?: string;
  couponCode?: string;
}

export interface BuildOrderPayloadProps {
  orderId: string;
  amount: number;
  userId: string;
  customerName: string;
  customerEmail: string;
}

export interface UpdatePaymentStatusPayloadProps {
  orderId: string;
  paymentId: string | undefined;
  status: "SUCCESS" | "FAILED";
}

export interface CreateSubscriptionPayload {
  userId: string;
  type: SubscriptionType;
  amount: number;
  duration: number;
}

export interface PrepYatraPaymentPayload extends AddPaymentToDBRequestPayloadProps {
  subscriptionType: SubscriptionType;
  subscriptionDuration: number;
  expiresAt: Date;
}

// ================================
// PREP YATRA API TYPES
// ================================

export interface AddRecruiterToDBPayloadProps {
  userId: string;
  recruiterName: string;
  email?: string;
  phone?: string;
  company?: string;
  appliedPosition?: string;
  applicationStatus?: string;
  lastContacted?: string;
  comments?: string;
  follow_up_date?: string;
  last_interview_date?: string;
  link?: string;
}

export interface AddPrepLogToDBPayloadProps {
  userId: string;
  title: string;
  description: string;
  timeSpent: number;
}

// ================================
// USER INTEREST API TYPES
// ================================

export interface CreateUserInterestRequestProps {
  userId: string;
  eventType: InterestEventType;
  eventDescription?: string;
  metadata?: Record<string, any>;
  source: "WEBAPP" | "PREPYATRA" | "ADMIN" | "API";
}

export interface GetUserInterestsRequestProps {
  userId?: string;
  eventType?: InterestEventType;
  source?: "WEBAPP" | "PREPYATRA" | "ADMIN" | "API";
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface UserInterestResponseProps {
  _id: string;
  userId: string;
  eventType: InterestEventType;
  eventDescription?: string;
  metadata?: Record<string, any>;
  isActive: boolean;
  source: "WEBAPP" | "PREPYATRA" | "ADMIN" | "API";
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

// ================================
// GAMIFICATION API TYPES
// ================================

export interface UpdateGamificationRecordBody {
  gamificationRecordId: string;
}
