/**
 * Shiksha course rules shared by the API, Platform and Admin so they always
 * agree on what a Paid Course is. See CONTEXT.md ("Shiksha Courses").
 */

/** A Course is paid when its price, in whole rupees, is above 0. */
export const isPaidCourse = (course: { price?: number | null }): boolean =>
  typeof course.price === "number" && course.price > 0;
