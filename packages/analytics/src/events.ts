/**
 * The TBE event catalog — the only events any TBE app or the API may send to GA4.
 *
 * Naming: GA4 snake_case. Where GA4 has a recommended event we use its name and
 * params (`login`, `sign_up`, `search`, `share`, `begin_checkout`,
 * `add_payment_info`, `purchase`, `level_up`) so GA's built-in reports light up.
 *
 * Adding an event: add it here, give it a params shape in `AnalyticsEventParamsMap`,
 * and list it in docs/analytics/README.md. `trackEvent` only accepts names from this
 * catalog, so typos and one-off strings fail type-checking.
 */
export const ANALYTICS_EVENTS = {
  // Navigation & UI (automatic — fired by the app shell / delegated listeners)
  PAGE_VIEW: "page_view",
  UI_CLICK: "ui_click",
  UI_FORM_SUBMIT: "ui_form_submit",

  // Auth & lifecycle
  LOGIN_CLICK: "login_click",
  LOGIN_REDIRECT_CLICK: "login_redirect_click",
  SIGNUP_CLICK: "signup_click",
  LOGIN: "login",
  SIGN_UP: "sign_up",
  LOGOUT: "logout",
  USER_ACTIVATED: "user_activated",

  // Onboarding
  ONBOARDING_STEP_NEXT: "onboarding_step_next",
  ONBOARDING_STEP_BACK: "onboarding_step_back",
  ONBOARDING_SUBMIT: "onboarding_submit",
  ONBOARDING_COMPLETE: "onboarding_complete",
  ONBOARDING_ERROR: "onboarding_error",

  // Courses (Shiksha)
  COURSE_ENROLL: "course_enroll",
  COURSE_CHAPTER_START: "course_chapter_start",
  COURSE_CHAPTER_COMPLETE: "course_chapter_complete",
  COURSE_COMPLETE: "course_complete",

  // Interview / DSA sheets
  INTERVIEW_SHEET_ENROLL: "interview_sheet_enroll",
  INTERVIEW_SHEET_COMPLETE: "interview_sheet_complete",
  QUESTION_START: "question_start",
  QUESTION_COMPLETE: "question_complete",
  QUESTION_UNCOMPLETE: "question_uncomplete",
  QUESTION_STAR: "question_star",
  DSA_QUESTION_VIEW: "dsa_question_view",

  // Projects
  PROJECT_ENROLL: "project_enroll",
  PROJECT_CHAPTER_COMPLETE: "project_chapter_complete",
  PROJECT_CHAPTER_UNCOMPLETE: "project_chapter_uncomplete",
  PROJECT_COMPLETE: "project_complete",

  // Certificates
  CERTIFICATE_GENERATE: "certificate_generate",
  CERTIFICATE_DOWNLOAD: "certificate_download",

  // Quizzes
  QUIZ_START: "quiz_start",
  QUIZ_COMPLETE: "quiz_complete",
  QUIZ_RESULTS_VIEW: "quiz_results_view",

  // Prep Yatra
  PREP_LOG_CREATE: "prep_log_create",
  PREP_LOG_UPDATE: "prep_log_update",
  PREP_LOG_DELETE: "prep_log_delete",
  CHALLENGE_CREATE: "challenge_create",
  CHALLENGE_UPDATE: "challenge_update",
  CHALLENGE_DELETE: "challenge_delete",
  CHALLENGE_LOG_CREATE: "challenge_log_create",
  RECRUITER_CONTACT_CREATE: "recruiter_contact_create",
  RECRUITER_CONTACT_UPDATE: "recruiter_contact_update",
  RECRUITER_CONTACT_DELETE: "recruiter_contact_delete",

  // Resume Yatra
  RESUME_BUILDER_COMPLETE: "resume_builder_complete",

  // Engagement
  SHARE: "share",
  FEEDBACK_SUBMIT: "feedback_submit",
  POINTS_EARNED: "points_earned",
  LEVEL_UP: "level_up",

  // Site search
  SITE_SEARCH_OPEN: "site_search_open",
  SEARCH: "search",
  SITE_SEARCH_NO_RESULTS: "site_search_no_results",
  SITE_SEARCH_RESULT_CLICK: "site_search_result_click",

  // Checkout & revenue
  COUPON_APPLY: "coupon_apply",
  VIEW_ITEM: "view_item",
  BEGIN_CHECKOUT: "begin_checkout",
  ADD_PAYMENT_INFO: "add_payment_info",
  CHECKOUT_PAYMENT_FAILED: "checkout_payment_failed",
  PURCHASE: "purchase",

  // Referrals
  REFERRAL_CODE_APPLY: "referral_code_apply",
  REFERRAL_LINK_COPY: "referral_link_copy",
  REFERRAL_SHARE_CLICK: "referral_share_click",
} as const;

export type AnalyticsEventKey = keyof typeof ANALYTICS_EVENTS;
export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[AnalyticsEventKey];

/** GA4 only stores flat scalar params; objects are dropped by GA. */
export type AnalyticsParamValue = string | number | boolean | null | undefined;

/** A GA4 ecommerce item (only used by checkout/purchase events). */
export interface AnalyticsItem {
  item_id: string;
  item_name?: string;
  item_category?: string;
  price?: number;
  quantity?: number;
}

/**
 * Where the event originated inside the app — a stable, snake_case component or
 * surface id such as `course_hero`, `checkout_page`, `login_card`. `app_id` and
 * `page_path` are attached automatically; `source` is the caller's job.
 */
export interface AnalyticsOriginParams {
  source?: string;
}

interface EcommerceParams {
  currency: "INR";
  value: number;
  coupon?: string;
  items: AnalyticsItem[];
}

interface SheetQuestionParams {
  question_id: string;
  sheet_id?: string;
  sheet_name?: string;
  topic?: string;
}

type EmptyParams = Record<never, never>;

interface CrudParams {
  item_id?: string;
}

/** Per-event param shapes. Every event in the catalog must appear here. */
export interface AnalyticsEventParamsMap {
  page_view: {
    page_path: string;
    page_location?: string;
    page_title?: string;
    page_referrer?: string;
  };
  ui_click: {
    element_tag: string;
    element_id?: string;
    click_label?: string;
    link_href?: string;
    is_outbound?: boolean;
  };
  ui_form_submit: { form_name: string };

  login_click: { method: "google"; label?: string };
  login_redirect_click: EmptyParams;
  signup_click: { content_type?: string };
  login: { method: "google" };
  sign_up: { method: "google" };
  logout: EmptyParams;
  user_activated: { product_id?: string };

  onboarding_step_next: { product_id: string; step: number };
  onboarding_step_back: { product_id: string; step: number };
  onboarding_submit: { product_id: string };
  onboarding_complete: { product_id: string };
  onboarding_error: { product_id: string; error_message: string };

  course_enroll: { course_id: string; course_name?: string };
  course_chapter_start: {
    course_id?: string;
    chapter_id: string;
    chapter_name?: string;
  };
  course_chapter_complete: { course_id: string; chapter_id: string };
  course_complete: {
    course_id: string;
    course_name?: string;
    total_chapters?: number;
  };

  interview_sheet_enroll: { sheet_id: string; sheet_name?: string };
  interview_sheet_complete: {
    sheet_id: string;
    sheet_name?: string;
    total_questions?: number;
  };
  question_start: {
    question_id: string;
    question_title?: string;
    frequency?: string;
    is_completed?: boolean;
  };
  question_complete: SheetQuestionParams;
  question_uncomplete: SheetQuestionParams;
  question_star: SheetQuestionParams & { starred: boolean };
  dsa_question_view: { question_id: string; topic?: string };

  project_enroll: {
    project_id: string;
    project_name?: string;
    difficulty_level?: string;
  };
  project_chapter_complete: {
    project_id: string;
    chapter_id: string;
    project_name?: string;
  };
  project_chapter_uncomplete: { project_id: string; chapter_id: string };
  project_complete: {
    project_id: string;
    project_name?: string;
    total_chapters?: number;
  };

  certificate_generate: { content_type: "webinar"; content_id: string };
  certificate_download: { certificate_name?: string };

  quiz_start: { quiz_id: string; question_count: number };
  quiz_complete: {
    quiz_id: string;
    question_count: number;
    correct_count: number;
    time_spent_sec?: number;
  };
  quiz_results_view: { quiz_id: string };

  prep_log_create: { time_spent_min?: number };
  prep_log_update: CrudParams;
  prep_log_delete: CrudParams;
  challenge_create: { challenge_category?: string; total_days?: number };
  challenge_update: CrudParams;
  challenge_delete: CrudParams;
  challenge_log_create: CrudParams & { day?: number; hours_spent?: number };
  recruiter_contact_create: CrudParams;
  recruiter_contact_update: CrudParams;
  recruiter_contact_delete: CrudParams;

  resume_builder_complete: { score: number };

  share: {
    method: string;
    content_type: "resource" | "resume" | "course" | "sheet" | "project";
    item_id?: string;
  };
  feedback_submit: { content_type: string; content_id?: string };
  points_earned: {
    points: number;
    action_type: string;
    total_points?: number;
  };
  level_up: { level: number; character?: string };

  site_search_open: {
    open_method: "trigger" | "shortcut";
    surface_app: string;
  };
  search: { search_term: string; result_count: number };
  site_search_no_results: { search_term: string };
  site_search_result_click: {
    search_term: string;
    result_kind: string;
    result_rank: number;
    destination_app: string;
  };

  coupon_apply: { coupon: string; item_id?: string };
  view_item: EcommerceParams;
  begin_checkout: EcommerceParams;
  add_payment_info: EcommerceParams & { payment_type?: string };
  checkout_payment_failed: {
    item_id?: string;
    product_type?: string;
    error_message?: string;
  };
  purchase: EcommerceParams & { transaction_id: string };

  referral_code_apply: { via: "link" | "manual" };
  referral_link_copy: { target: "link" | "code" };
  referral_share_click: { channel: "whatsapp" | "linkedin" | "x" };
}

export type AnalyticsEventParams<E extends AnalyticsEventName> =
  AnalyticsEventParamsMap[E] & AnalyticsOriginParams;

/**
 * A ready-to-send event, used where an event is passed around as data
 * (e.g. `triggerGamifiedAction({ analytics })`).
 */
export type AnalyticsEventInput = {
  [E in AnalyticsEventName]: {
    event: E;
    params: AnalyticsEventParams<E>;
  };
}[AnalyticsEventName];

const EVENT_NAMES = new Set<string>(Object.values(ANALYTICS_EVENTS));

export const isAnalyticsEventName = (
  value: unknown,
): value is AnalyticsEventName =>
  typeof value === "string" && EVENT_NAMES.has(value);
