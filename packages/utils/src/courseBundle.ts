/**
 * Pure validator for the Course Bundle contract.
 *
 * Intentionally free of database, network, filesystem and framework imports:
 * the import endpoint, the CI job that validates contributed files and the
 * Admin importer pre-flight check all call this same synchronous function.
 *
 * Errors accumulate instead of stopping at the first problem so a contributor
 * sees everything wrong with their file in a single pass.
 */

import { isCourseTheme, validateCourseLanding } from "@tbe/constants";
import type {
  CourseBundle,
  CourseBundleDifficulty,
  CourseBundleRoadmap,
  CourseBundleValidationError,
  CourseBundleValidationResult,
  CreditRole,
} from "@tbe/types";

import { compileStepContent } from "./stepContent";

export const COURSE_BUNDLE_SCHEMA_VERSION = "shiksha-course@2";

/** Returned for any pricing field in a Bundle: prices and coupons are Admin-only. */
export const PRICING_IN_ADMIN_ERROR =
  "Pricing is set in Admin, not in a Course Bundle";

const PRICING_FIELDS = [
  "price",
  "compareAtPrice",
  "isPremium",
  "coupons",
  "coupon",
  "couponId",
  "couponIds",
  "couponCode",
  "featuredCoupon",
  "featuredCouponId",
] as const;

export const COURSE_BUNDLE_ROADMAPS: CourseBundleRoadmap[] = [
  "Frontend",
  "Backend",
  "Fullstack",
  "Tech",
  "DSA",
  "AI",
  "Data",
  "GTM",
];

export const COURSE_BUNDLE_DIFFICULTIES: CourseBundleDifficulty[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

export const CREDIT_ROLES: CreditRole[] = [
  "AUTHOR",
  "CO_AUTHOR",
  "REVIEWER",
  "EDITOR",
];

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CHAPTER_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_HANDLE_PATTERN =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validateRequiredString = (
  value: unknown,
  field: string,
  errors: CourseBundleValidationError[],
): boolean => {
  if (value === undefined || value === null || value === "") {
    errors.push({ field, message: `${field} is required` });
    return false;
  }
  if (!isNonEmptyString(value)) {
    errors.push({ field, message: `${field} must be a non-empty string` });
    return false;
  }
  return true;
};

const validateOptionalString = (
  value: unknown,
  field: string,
  errors: CourseBundleValidationError[],
) => {
  if (value === undefined) return;
  if (typeof value !== "string") {
    errors.push({ field, message: `${field} must be a string` });
  }
};

const validateOptionalBoolean = (
  value: unknown,
  field: string,
  errors: CourseBundleValidationError[],
) => {
  if (value === undefined) return;
  if (typeof value !== "boolean") {
    errors.push({ field, message: `${field} must be a boolean` });
  }
};

const validateCredits = (
  value: unknown,
  field: string,
  errors: CourseBundleValidationError[],
) => {
  if (value === undefined) return;
  if (!Array.isArray(value)) {
    errors.push({ field, message: `${field} must be an array` });
    return;
  }

  value.forEach((credit, index) => {
    const creditField = `${field}[${index}]`;
    if (!isPlainObject(credit)) {
      errors.push({
        field: creditField,
        message: `${creditField} must be an object`,
      });
      return;
    }

    const hasHandle = validateRequiredString(
      credit.githubHandle,
      `${creditField}.githubHandle`,
      errors,
    );
    if (
      hasHandle &&
      !GITHUB_HANDLE_PATTERN.test(credit.githubHandle as string)
    ) {
      errors.push({
        field: `${creditField}.githubHandle`,
        message: `${creditField}.githubHandle must be a valid GitHub handle`,
      });
    }

    validateRequiredString(
      credit.displayName,
      `${creditField}.displayName`,
      errors,
    );

    if (credit.role === undefined) {
      errors.push({
        field: `${creditField}.role`,
        message: `${creditField}.role is required`,
      });
    } else if (!CREDIT_ROLES.includes(credit.role as CreditRole)) {
      errors.push({
        field: `${creditField}.role`,
        message: `${creditField}.role must be one of ${CREDIT_ROLES.join(", ")}`,
      });
    }
  });
};

const validateCourse = (
  value: unknown,
  errors: CourseBundleValidationError[],
) => {
  if (!isPlainObject(value)) {
    errors.push({
      field: "course",
      message:
        value === undefined ? "course is required" : "course must be an object",
    });
    return;
  }

  if (validateRequiredString(value.slug, "course.slug", errors)) {
    if (!SLUG_PATTERN.test(value.slug as string)) {
      errors.push({
        field: "course.slug",
        message:
          "course.slug must be lowercase alphanumeric words separated by single hyphens",
      });
    }
  }

  validateRequiredString(value.title, "course.title", errors);
  validateRequiredString(value.description, "course.description", errors);
  validateRequiredString(value.coverImageURL, "course.coverImageURL", errors);
  validateOptionalString(value.meta, "course.meta", errors);

  if (value.roadmap === undefined) {
    errors.push({
      field: "course.roadmap",
      message: "course.roadmap is required",
    });
  } else if (
    !COURSE_BUNDLE_ROADMAPS.includes(value.roadmap as CourseBundleRoadmap)
  ) {
    errors.push({
      field: "course.roadmap",
      message: `course.roadmap must be one of ${COURSE_BUNDLE_ROADMAPS.join(", ")}`,
    });
  }

  if (value.difficulty === undefined) {
    errors.push({
      field: "course.difficulty",
      message: "course.difficulty is required",
    });
  } else if (
    !COURSE_BUNDLE_DIFFICULTIES.includes(
      value.difficulty as CourseBundleDifficulty,
    )
  ) {
    errors.push({
      field: "course.difficulty",
      message: `course.difficulty must be one of ${COURSE_BUNDLE_DIFFICULTIES.join(", ")}`,
    });
  }

  for (const field of PRICING_FIELDS) {
    if (value[field] !== undefined) {
      errors.push({
        field: `course.${field}`,
        message: PRICING_IN_ADMIN_ERROR,
      });
    }
  }

  if (value.features !== undefined) {
    if (!Array.isArray(value.features)) {
      errors.push({
        field: "course.features",
        message: "course.features must be an array",
      });
    } else {
      value.features.forEach((feature, index) => {
        if (!isNonEmptyString(feature)) {
          errors.push({
            field: `course.features[${index}]`,
            message: `course.features[${index}] must be a non-empty string`,
          });
        }
      });
    }
  }

  validateCredits(value.credits, "course.credits", errors);
};

const validateStep = (
  step: Record<string, unknown>,
  field: string,
  errors: CourseBundleValidationError[],
) => {
  const invalid = (key: string, message: string) =>
    errors.push({ field: `${field}.${key}`, message });
  const {
    type = "CHAPTER",
    contentFormat = "MARKDOWN",
    durationMinutes,
  } = step;
  if (type !== "CHAPTER" && type !== "MINI_PROJECT") {
    invalid("type", "Expected CHAPTER or MINI_PROJECT");
  }
  if (contentFormat !== "MARKDOWN" && contentFormat !== "MDX") {
    invalid("contentFormat", "Expected MARKDOWN or MDX");
  }
  if (contentFormat === "MDX" && isNonEmptyString(step.content)) {
    const result = compileStepContent(step.content, "MDX");
    if ("error" in result) {
      const { line, column, message } = result.error;
      invalid(
        "content",
        `line ${line ?? 1}, column ${column ?? 1}: ${message}`,
      );
    }
  }
  validateOptionalBoolean(step.isFreePreview, `${field}.isFreePreview`, errors);
  if (
    durationMinutes !== undefined &&
    (typeof durationMinutes !== "number" ||
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1)
  ) {
    invalid("durationMinutes", "Expected a positive whole number of minutes");
  }
  const { requirements } = step;
  if (
    type === "CHAPTER" &&
    (requirements !== undefined ||
      step.starterRepoUrl !== undefined ||
      step.solutionUrl !== undefined)
  ) {
    invalid("type", "Project fields require a Mini Project");
  }
  if (type === "MINI_PROJECT" || requirements !== undefined) {
    if (
      !Array.isArray(requirements) ||
      !requirements.length ||
      requirements.length > 20 ||
      !requirements.every(
        (item) => isNonEmptyString(item) && item.length <= 200,
      )
    ) {
      invalid(
        "requirements",
        "Expected 1–20 items of at most 200 characters each",
      );
    }
  }
  for (const key of ["starterRepoUrl", "solutionUrl"]) {
    const value = step[key];
    if (value === undefined) continue;
    const url =
      typeof value === "string" && URL.canParse(value) ? new URL(value) : null;
    if (
      url?.protocol !== "https:" ||
      url.username ||
      url.password ||
      (key === "starterRepoUrl" &&
        (url.hostname !== "github.com" || url.pathname === "/"))
    ) {
      invalid(
        key,
        key === "starterRepoUrl"
          ? "Expected an HTTPS GitHub URL"
          : "Expected an HTTPS URL",
      );
    }
  }
};

const validateChapters = (
  value: unknown,
  errors: CourseBundleValidationError[],
  legacy: boolean,
) => {
  if (value === undefined) {
    errors.push({ field: "chapters", message: "chapters is required" });
    return;
  }
  if (!Array.isArray(value)) {
    errors.push({ field: "chapters", message: "chapters must be an array" });
    return;
  }
  if (value.length === 0) {
    errors.push({
      field: "chapters",
      message: "chapters must contain at least one chapter",
    });
    return;
  }

  const seenKeys = new Set<string>();

  value.forEach((chapter, index) => {
    const field = `chapters[${index}]`;
    if (!isPlainObject(chapter)) {
      errors.push({ field, message: `${field} must be an object` });
      return;
    }

    if (
      validateRequiredString(chapter.chapterKey, `${field}.chapterKey`, errors)
    ) {
      const chapterKey = chapter.chapterKey as string;
      if (!CHAPTER_KEY_PATTERN.test(chapterKey)) {
        errors.push({
          field: `${field}.chapterKey`,
          message: `${field}.chapterKey must be lowercase alphanumeric words separated by single hyphens`,
        });
      } else if (seenKeys.has(chapterKey)) {
        errors.push({
          field: `${field}.chapterKey`,
          message: `${field}.chapterKey "${chapterKey}" is duplicated in this bundle`,
        });
      } else {
        seenKeys.add(chapterKey);
      }
    }

    validateRequiredString(chapter.title, `${field}.title`, errors);
    validateRequiredString(chapter.content, `${field}.content`, errors);
    validateOptionalBoolean(chapter.isOptional, `${field}.isOptional`, errors);
    if (!legacy) validateStep(chapter, field, errors);
    validateCredits(chapter.credits, `${field}.credits`, errors);
  });
};

/**
 * Validates unknown input against the Course Bundle contract.
 * Returns the typed Bundle when valid, or every field-level error found.
 */
export const validateCourseBundle = (
  input: unknown,
): CourseBundleValidationResult => {
  const errors: CourseBundleValidationError[] = [];

  if (!isPlainObject(input)) {
    return {
      valid: false,
      errors: [{ field: "root", message: "Bundle must be an object" }],
    };
  }

  if (input.schemaVersion === undefined) {
    errors.push({
      field: "schemaVersion",
      message: "schemaVersion is required",
    });
  } else if (
    input.schemaVersion !== COURSE_BUNDLE_SCHEMA_VERSION &&
    input.schemaVersion !== "shiksha-course@1"
  ) {
    errors.push({
      field: "schemaVersion",
      message: `schemaVersion must be "shiksha-course@1" or "${COURSE_BUNDLE_SCHEMA_VERSION}"`,
    });
  }

  validateCourse(input.course, errors);
  let landing;
  if (isPlainObject(input.course)) {
    const course = input.course;
    if (course.theme !== undefined && !isCourseTheme(course.theme)) {
      errors.push({ field: "course.theme", message: "Unknown course theme" });
    }
    if (course.landing !== undefined) {
      const result = validateCourseLanding(course.landing);
      if ("value" in result) landing = result.value;
      else
        for (const problem of result.errors) {
          errors.push({
            ...problem,
            field:
              problem.field === "landing"
                ? "course.landing"
                : `course.landing.${problem.field}`,
          });
        }
    }
  }
  const legacy = input.schemaVersion === "shiksha-course@1";
  validateChapters(input.chapters, errors, legacy);

  if (errors.length > 0) return { valid: false, errors };

  const bundle = input as unknown as CourseBundle;
  if (!legacy)
    return {
      valid: true,
      bundle: { ...bundle, course: { ...bundle.course, landing } },
    };
  return {
    valid: true,
    bundle: {
      ...bundle,
      chapters: bundle.chapters.map(
        ({ chapterKey, title, content, isOptional, credits }) => ({
          chapterKey,
          title,
          content,
          isOptional,
          credits,
        }),
      ),
    },
  };
};
