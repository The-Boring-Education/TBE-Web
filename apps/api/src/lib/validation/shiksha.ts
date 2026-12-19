import { getCoursePricingError } from "@tbe/constants";

import type { StepCompileError, StepContentFormat } from "@/lib/interfaces";
import { compileStepContent } from "@/lib/services/shiksha/stepContent";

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
