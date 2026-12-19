import {
  getCoursePricingError,
  isCourseTheme,
  validateCourseLanding,
} from "@tbe/constants";
import type { CourseStepFields } from "@tbe/types";

import type { StepCompileError, StepContentFormat } from "@/lib/interfaces";
import { compileStepContent } from "@/lib/services/shiksha/stepContent";

export const httpsUrl = (url: unknown): url is string => {
  if (typeof url !== "string" || !/^https:\/\/[^\s\\]+$/i.test(url))
    return false;
  try {
    const parsed = new URL(url);
    return !parsed.username && !parsed.password;
  } catch {
    return false;
  }
};

export const validRepository = (url: unknown): url is string =>
  httpsUrl(url) &&
  url.length <= 300 &&
  /^https:\/\/github\.com\/[a-z\d](?:[a-z\d-]*[a-z\d])?\/(?!\.{1,2}\/?$)[\w.-]+\/?$/i.test(
    url,
  );

export const projectFieldsError = (
  step: CourseStepFields & { isOptional?: boolean; content?: string },
): string | null => {
  if (step.isOptional !== undefined && typeof step.isOptional !== "boolean")
    return "isOptional must be boolean";
  if (step.type === undefined || step.type === "CHAPTER") {
    return step.requirements || step.starterRepoUrl || step.solutionUrl
      ? "Project fields require a Mini Project"
      : null;
  }
  if (step.type !== "MINI_PROJECT") return "Unknown step type";
  if (typeof step.content !== "string" || !step.content.trim())
    return "A project brief is required";
  if (
    !Array.isArray(step.requirements) ||
    step.requirements.length < 1 ||
    step.requirements.length > 20 ||
    step.requirements.some(
      (item) => typeof item !== "string" || !item.trim() || item.length > 200,
    )
  ) {
    return "Provide 1–20 requirements of up to 200 characters each";
  }
  if (
    step.starterRepoUrl != null &&
    step.starterRepoUrl !== "" &&
    (!httpsUrl(step.starterRepoUrl) ||
      !/^https:\/\/github\.com\/[^/]/i.test(step.starterRepoUrl))
  ) {
    return "Starter repo must be an HTTPS GitHub URL";
  }
  if (
    step.solutionUrl != null &&
    step.solutionUrl !== "" &&
    !httpsUrl(step.solutionUrl)
  ) {
    return "Solution must be an HTTPS URL";
  }
  return null;
};

export const courseStepsError = (value: unknown) => {
  if (value === undefined) return null;
  if (!Array.isArray(value)) return "Expected a list of course steps";
  for (const step of value) {
    if (!step || typeof step !== "object") return "Invalid step";
    const error =
      projectFieldsError(step) ?? stepDurationError(step.durationMinutes);
    if (error) return error;
    const compileError = stepContentError(step.content, step.contentFormat);
    if (compileError) return describeStepContentError(compileError);
  }
  return null;
};
export function normalizeLandingWrite(body: Record<string, unknown>) {
  const errors: { field: string; message: string }[] = [];
  for (const field of Object.keys(body)) {
    if (
      field === "contentVersion" ||
      field.includes(".") ||
      field.startsWith("$")
    ) {
      errors.push({ field, message: "Field is not writable" });
    }
  }
  if ("theme" in body && !isCourseTheme(body.theme))
    errors.push({ field: "theme", message: "Unknown course theme" });
  if ("landing" in body) {
    const result = validateCourseLanding(body.landing);
    if (result.ok) body.landing = result.value;
    else errors.push(...result.errors);
  }
  return errors;
}

/**
 * Field checks for Shiksha course and step writes. Each returns a message for
 * a 400 response, or null when the input is valid.
 */

/** Validates price fields as they will be after the write, merging in the stored values. */
export const courseWritePricingError = (
  body: Record<string, unknown>,
  existing?: { price?: unknown; compareAtPrice?: unknown },
): string | null =>
  getCoursePricingError({
    price: "price" in body ? body.price : existing?.price,
    compareAtPrice:
      "compareAtPrice" in body ? body.compareAtPrice : existing?.compareAtPrice,
  })?.message ?? null;

/** A step's duration is optional; when sent it's a whole number of minutes ≥ 1, or null to clear. */
export const stepDurationError = (value: unknown): string | null =>
  value === undefined ||
  value === null ||
  (typeof value === "number" && Number.isInteger(value) && value >= 1)
    ? null
    : "Duration must be a whole number of minutes (1 or more)";

const STEP_CONTENT_FORMATS: StepContentFormat[] = ["MARKDOWN", "MDX"];

/**
 * What a step's content will be after a write, checked before saving: the
 * format must be known and MDX must compile, so broken MDX never reaches learners.
 */
export const stepContentError = (
  content: unknown,
  format: unknown = "MARKDOWN",
): StepCompileError | null => {
  if (!STEP_CONTENT_FORMATS.includes(format as StepContentFormat)) {
    return { message: "contentFormat must be MARKDOWN or MDX" };
  }
  if (format !== "MDX" || typeof content !== "string") return null;
  const result = compileStepContent(content, "MDX");
  return result.ok ? null : result.error;
};

/** "Line 4: Unknown component <Quizz>…" for a 400 message. */
export const describeStepContentError = (error: StepCompileError): string =>
  error.line ? `Line ${error.line}: ${error.message}` : error.message;
