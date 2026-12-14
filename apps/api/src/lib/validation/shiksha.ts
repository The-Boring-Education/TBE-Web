import { getCoursePricingError } from "@tbe/constants";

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
