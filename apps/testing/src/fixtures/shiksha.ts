/**
 * Shared Shiksha fixtures for integration tests (in-memory MongoDB). Later
 * Shiksha Paid Courses slices extend this file rather than redefining shapes.
 * See docs/specs/shiksha-paid-courses/00-contracts.md §15.
 */
import { signAccessToken } from "@api/lib/auth/jwt";
import { Coupon, Course, Payment, User } from "@api/lib/database/models";
import type { CouponDiscount } from "@tbe/types";
import type { CourseStepFields } from "@tbe/types";
import mongoose from "mongoose";

let sequence = 0;
const next = () => {
  sequence += 1;
  return sequence;
};

export interface ChapterFixture extends CourseStepFields {
  _id?: mongoose.Types.ObjectId;
  key: string;
  name: string;
  content: string;
  contentFormat?: "MARKDOWN" | "MDX";
  isFreePreview?: boolean;
  isOptional?: boolean;
}

export const makeChapter = (
  overrides: Partial<ChapterFixture> = {},
): ChapterFixture => {
  const n = next();
  return {
    _id: new mongoose.Types.ObjectId(),
    key: `chapter-${n}`,
    name: `Chapter ${n}`,
    content: `# Chapter ${n}\n\nSecret body of chapter ${n}.`,
    ...overrides,
  };
};

export const makeMiniProject = (overrides: Partial<ChapterFixture> = {}) =>
  makeChapter({
    type: "MINI_PROJECT",
    name: "Build a timer",
    content: "# Build a timer",
    contentFormat: "MDX",
    requirements: ["Start", "Stop"],
    starterRepoUrl: "https://github.com/tbe/timer",
    solutionUrl: "https://example.org/timer",
    ...overrides,
  });

/** A published, live course. `price` in whole rupees; omit it for a Free Course. */
export const makeCourse = async ({
  price,
  steps,
  chapters = steps ?? [
    makeChapter({ isFreePreview: true }),
    makeChapter(),
    makeChapter(),
  ],
  status = "PUBLISHED",
}: {
  price?: number;
  steps?: ChapterFixture[];
  chapters?: ChapterFixture[];
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
} = {}) => {
  const n = next();
  const course = await Course.create({
    name: `Course ${n}`,
    slug: `course-${n}`,
    description: `Course ${n} description`,
    meta: `Course ${n} overview`,
    coverImageURL: `https://cdn.example.com/course-${n}.png`,
    liveOn: new Date("2024-01-01T00:00:00.000Z"),
    status,
    roadmap: "Frontend",
    difficultyLevel: "Beginner",
    ...(price !== undefined ? { price, isPremium: price > 0 } : {}),
    chapters,
  });
  return course.toObject();
};

const seedUser = async (role: "learner" | "admin") => {
  const n = next();
  const _id = new mongoose.Types.ObjectId();
  const email = `${role}-${n}@example.com`;
  await User.collection.insertOne({
    _id,
    name: `${role} ${n}`,
    email,
    isOnboarded: true,
  });
  const token = signAccessToken({
    sub: _id.toString(),
    email,
    name: `${role} ${n}`,
    isOnboarded: true,
  });
  return { id: _id.toString(), email, token };
};

export const seedLearner = () => seedUser("learner");

/** Admin status comes from the admin list; mock `isAdminEmail` to accept this email. */
export const seedAdmin = () => seedUser("admin");

export const makeCoupon = (
  overrides: CouponDiscount & {
    code?: string;
    applicableProducts?: string[];
    isActive?: boolean;
    expiryDate?: Date;
    minimumAmount?: number;
    maxUsage?: number;
    currentUsage?: number;
  } = {},
) =>
  Coupon.create({
    code: `OFFER${next()}`,
    description: "Launch offer",
    createdBy: new mongoose.Types.ObjectId(),
    expiryDate: new Date(Date.now() + 86400000),
    ...(overrides.discountType !== "FLAT" && { discountPercentage: 20 }),
    ...overrides,
  });

/** A successful Purchase of a course by a learner. */
export const seedCoursePurchase = (userId: string, courseId: string) =>
  Payment.create({
    user: userId,
    productId: courseId,
    productType: "SHIKSHA",
    amount: 499,
    orderId: `order_test_${next()}`,
    paymentLink: "https://payments.example.com/session",
    status: "SUCCESS",
  });
