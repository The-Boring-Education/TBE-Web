/**
 * Shiksha course pricing rules shared by the API, Platform and Admin so they
 * always agree. Prices are whole rupees. See CONTEXT.md ("Shiksha Courses").
 */

/** A Course is paid when its price, in whole rupees, is above 0. */
export const isPaidCourse = (course: { price?: number | null }): boolean =>
  typeof course.price === "number" && course.price > 0;

export interface CoursePricingInput {
  price?: unknown;
  compareAtPrice?: unknown;
}

export interface CoursePricingError {
  field: "price" | "compareAtPrice";
  message: string;
}

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

const isWholeRupees = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * The first problem with a course's price fields, or null when they're valid.
 * Price: empty or a whole number of rupees ≥ 0. Crossed-out price: empty, 0,
 * or a whole number at least the price.
 */
export const getCoursePricingError = ({
  price,
  compareAtPrice,
}: CoursePricingInput): CoursePricingError | null => {
  if (!isBlank(price) && !isWholeRupees(price)) {
    return {
      field: "price",
      message: "Price must be a whole number of rupees (0 or more)",
    };
  }
  if (isBlank(compareAtPrice)) return null;
  if (!isWholeRupees(compareAtPrice)) {
    return {
      field: "compareAtPrice",
      message: "Crossed-out price must be a whole number of rupees",
    };
  }
  const paidPrice = isWholeRupees(price) ? price : 0;
  if (compareAtPrice > 0 && compareAtPrice < paidPrice) {
    return {
      field: "compareAtPrice",
      message: "Crossed-out price must be 0 or at least the price",
    };
  }
  return null;
};
