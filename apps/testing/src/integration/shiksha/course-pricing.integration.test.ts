/**
 * Course pricing (integration, in-memory MongoDB): course create and update
 * store prices in whole rupees, refuse a crossed-out price below the price,
 * and derive isPremium; step duration is validated and can be cleared.
 * Covers C2 test 2 (docs/specs/shiksha-paid-courses/02-course-editor.md).
 */
import { Course } from "@api/lib/database/models";
import chapterByIdHandler from "@api/pages/api/v1/shiksha/[courseId]/chapter/[chapterId]/index";
import chapterHandler from "@api/pages/api/v1/shiksha/[courseId]/chapter/index";
import courseByIdHandler from "@api/pages/api/v1/shiksha/[courseId]/index";
import shikshaHandler from "@api/pages/api/v1/shiksha/index";
import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks, type RequestMethod } from "node-mocks-http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { makeCourse } from "../../fixtures/shiksha";
import { clearCollections, startMongo } from "../leaderboard/mongo";

// Admin writes: the declared admin guard is mocked to pass.
vi.mock("@api/middleware/requestLogger", async () => ({
  withApiHandler: (await import("../../test-utils/api-handler-mock"))
    .withApiHandlerMock,
}));

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;

const call = async (
  handler: Handler,
  method: RequestMethod,
  query: Record<string, string>,
  body?: Record<string, unknown>,
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query,
    body,
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

const newCourse = (overrides: Record<string, unknown> = {}) => ({
  name: "React Basics",
  title: "React Basics",
  slug: "react-basics",
  description: "Learn React",
  coverImageURL: "https://cdn.example.com/react.png",
  liveOn: "2026-01-01",
  roadmap: "Frontend",
  difficultyLevel: "Beginner",
  ...overrides,
});

const stored = async (slug: string) => Course.findOne({ slug }).lean();

describe("Course pricing (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("course_pricing");
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => clearCollections());

  it("creates a paid course in whole rupees and derives isPremium, ignoring the request's isPremium", async () => {
    const created = await call(
      shikshaHandler,
      "POST",
      {},
      newCourse({
        price: 499,
        compareAtPrice: 999,
        isPremium: false,
      }),
    );

    expect(created.status).toBe(200);
    expect(await stored("react-basics")).toMatchObject({
      price: 499,
      compareAtPrice: 999,
      isPremium: true,
    });
  });

  it("creates a course with no price as a Free Course", async () => {
    await call(shikshaHandler, "POST", {}, newCourse({ isPremium: true }));

    expect((await stored("react-basics"))?.isPremium).toBe(false);
  });

  it.each([
    [{ price: 9.5 }, "Price must be a whole number of rupees (0 or more)"],
    [{ price: -1 }, "Price must be a whole number of rupees (0 or more)"],
    [{ price: "499" }, "Price must be a whole number of rupees (0 or more)"],
    [
      { price: 499, compareAtPrice: 199 },
      "Crossed-out price must be 0 or at least the price",
    ],
    [
      { price: 499, compareAtPrice: 999.5 },
      "Crossed-out price must be a whole number of rupees",
    ],
  ])("refuses to create a course with %o", async (pricing, message) => {
    const created = await call(shikshaHandler, "POST", {}, newCourse(pricing));

    expect(created.status).toBe(400);
    expect(created.body.message).toBe(message);
    expect(await stored("react-basics")).toBeNull();
  });

  it("checks an update against the stored price, so changing one field can't leave them inconsistent", async () => {
    const course = await makeCourse({ price: 499 });
    const courseId = String(course._id);

    const tooLow = await call(
      courseByIdHandler,
      "PATCH",
      { courseId },
      {
        compareAtPrice: 199,
      },
    );
    const raisedPrice = await call(
      courseByIdHandler,
      "PATCH",
      { courseId },
      {
        compareAtPrice: 999,
      },
    );
    const priceAboveCompareAt = await call(
      courseByIdHandler,
      "PATCH",
      { courseId },
      {
        price: 1499,
      },
    );

    expect(tooLow.status).toBe(400);
    expect(raisedPrice.status).toBe(200);
    expect(priceAboveCompareAt.status).toBe(400);
    expect(await Course.findById(courseId).lean()).toMatchObject({
      price: 499,
      compareAtPrice: 999,
    });
  });

  it("makes a course free again when the price is set to 0, and clears the crossed-out price with null", async () => {
    const course = await makeCourse({ price: 499 });
    const courseId = String(course._id);
    await call(
      courseByIdHandler,
      "PATCH",
      { courseId },
      { compareAtPrice: 999 },
    );

    const freed = await call(
      courseByIdHandler,
      "PATCH",
      { courseId },
      {
        price: 0,
        compareAtPrice: null,
      },
    );

    expect(freed.status).toBe(200);
    const after = await Course.findById(courseId).lean();
    expect(after?.isPremium).toBe(false);
    expect(after?.compareAtPrice ?? null).toBeNull();
  });

  it("stores a step's duration, refuses a bad one, and clears it with null", async () => {
    const course = await makeCourse({ chapters: [] });
    const courseId = String(course._id);

    const bad = await call(
      chapterHandler,
      "POST",
      { courseId },
      {
        key: "intro",
        name: "Intro",
        content: "Hello",
        durationMinutes: 0,
      },
    );
    const added = await call(
      chapterHandler,
      "POST",
      { courseId },
      {
        key: "intro",
        name: "Intro",
        content: "Hello",
        durationMinutes: 15,
      },
    );
    expect(bad.status).toBe(400);
    expect(added.status).toBe(200);

    const stepId = String(
      (await Course.findById(courseId).lean())!.chapters[0]!._id,
    );
    expect(
      (await Course.findById(courseId).lean())!.chapters[0]!.durationMinutes,
    ).toBe(15);

    const badUpdate = await call(
      chapterByIdHandler,
      "PATCH",
      { courseId, chapterId: stepId },
      {
        durationMinutes: 2.5,
      },
    );
    const cleared = await call(
      chapterByIdHandler,
      "PATCH",
      { courseId, chapterId: stepId },
      {
        durationMinutes: null,
      },
    );

    expect(badUpdate.status).toBe(400);
    expect(cleared.status).toBe(200);
    expect(
      (await Course.findById(courseId).lean())!.chapters[0]!.durationMinutes,
    ).toBeUndefined();
  });
});
