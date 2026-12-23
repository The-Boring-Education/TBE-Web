import { getCoursePricingError, isPaidCourse } from "@tbe/constants";

import type { Course, CourseFormData, RoadmapType } from "@/types";

/**
 * The course editor's Details & Price form: its state (prices kept as typed
 * text so "9.5" or "" can be validated), validation and the API payload.
 */

export interface CourseFormState {
  name: string;
  slug: string;
  description: string;
  meta: string;
  coverImageURL: string;
  liveOn: string;
  roadmap: RoadmapType;
  difficultyLevel: "Beginner" | "Intermediate" | "Advanced";
  features: string[];
  /** Whole rupees as typed; empty means a Free Course. */
  price: string;
  /** Crossed-out price as typed; empty means none. */
  compareAtPrice: string;
}

export type CourseFormErrors = Partial<Record<keyof CourseFormState, string>>;

const today = () => new Date().toISOString().split("T")[0];

export const EMPTY_COURSE_FORM: CourseFormState = {
  name: "",
  slug: "",
  description: "",
  meta: "",
  coverImageURL: "",
  liveOn: today(),
  roadmap: "Fullstack",
  difficultyLevel: "Intermediate",
  features: [],
  price: "",
  compareAtPrice: "",
};

const rupeesToText = (value?: number | null) =>
  typeof value === "number" && value > 0 ? String(value) : "";

export const courseToFormState = (course: Course): CourseFormState => ({
  name: course.name || course.title || "",
  slug: course.slug || "",
  description: course.description || "",
  meta: course.meta || "",
  coverImageURL: course.coverImageURL || "",
  liveOn: course.liveOn
    ? new Date(course.liveOn).toISOString().split("T")[0]
    : today(),
  roadmap: course.roadmap || "Fullstack",
  difficultyLevel: course.difficultyLevel || "Intermediate",
  features: course.features || [],
  price: rupeesToText(course.price),
  compareAtPrice: rupeesToText(course.compareAtPrice),
});

/** Empty text is "no value"; anything else must parse as a number (NaN fails validation). */
const parseRupees = (text: string): number | null =>
  text.trim() === "" ? null : Number(text);

export const isFormPaidCourse = (state: Pick<CourseFormState, "price">) =>
  isPaidCourse({ price: parseRupees(state.price) });

export const validateCourseForm = (
  state: CourseFormState,
): CourseFormErrors => {
  const errors: CourseFormErrors = {};
  if (!state.name.trim()) errors.name = "Course name is required";
  if (!state.slug.trim()) errors.slug = "Slug is required";
  if (!state.coverImageURL.trim())
    errors.coverImageURL = "Cover image URL is required";

  const pricingError = getCoursePricingError({
    price: parseRupees(state.price),
    compareAtPrice: parseRupees(state.compareAtPrice),
  });
  if (pricingError) errors[pricingError.field] = pricingError.message;

  return errors;
};

export const toCoursePayload = (
  state: CourseFormState,
): Omit<CourseFormData, "status"> => ({
  name: state.name.trim(),
  slug: state.slug.trim(),
  description: state.description,
  meta: state.meta,
  coverImageURL: state.coverImageURL.trim(),
  liveOn: state.liveOn,
  roadmap: state.roadmap,
  difficultyLevel: state.difficultyLevel,
  features: state.features,
  price: parseRupees(state.price) ?? 0,
  // null clears a crossed-out price that was removed.
  compareAtPrice: parseRupees(state.compareAtPrice) || null,
});
