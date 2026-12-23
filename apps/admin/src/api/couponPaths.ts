export const couponAdminPaths = {
  collection: "/admin/coupon",
  maximumPrice: "/admin/coupon/maximum-price",
  course: (courseId: string) => `/admin/shiksha/${courseId}/coupons`,
  item: (couponId: string) => `/admin/coupon/${couponId}`,
  sheet: (couponId: string, sheetId: string) =>
    `/admin/coupon/${couponId}/sheets/${sheetId}`,
  bulkApply: (couponId: string) => `/admin/coupon/${couponId}/bulk-apply`,
} as const;
