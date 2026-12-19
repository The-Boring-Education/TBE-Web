/**
 * Course Access (integration, in-memory MongoDB): the real Shiksha routes never
 * send a Locked Step's content to someone who can't open it, whoever asks and
 * however they ask. Covers C1 tests 3–7, 9 and 11
 * (docs/specs/shiksha-paid-courses/01-course-access.md).
 */
import { Course, UserCourse } from "@api/lib/database/models";
import { getSearchableCoursesFromDB } from "@api/lib/database/queries/search";
import { addChapterToCourseInDB } from "@api/lib/database/queries/shiksha";
import courseByIdHandler from "@api/pages/api/v1/shiksha/[courseId]/index";
import shikshaHandler from "@api/pages/api/v1/shiksha/index";
import progressHandler from "@api/pages/api/v1/user/shiksha/course";
import enrollHandler from "@api/pages/api/v1/user/shiksha/enroll";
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

import {
  makeChapter,
  makeCourse,
  seedAdmin,
  seedCoursePurchase,
  seedLearner,
} from "../../fixtures/shiksha";
import { clearCollections, startMongo } from "../leaderboard/mongo";

const { adminEmails } = vi.hoisted(() => ({ adminEmails: new Set<string>() }));

vi.mock("@api/middleware/requestLogger", async () => ({
  withApiHandler: (await import("../../test-utils/api-handler-mock"))
    .withApiHandlerMock,
}));

vi.mock("@api/lib/services/admin-cache", () => ({
  isAdminEmail: async (email: string) => adminEmails.has(email),
}));

vi.mock("@api/lib/services/email", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendCourseEnrollmentEmail: vi.fn(async () => undefined),
}));

vi.mock("@api/lib/database/queries/learningAward", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  awardPoints: vi.fn(async () => null),
}));

vi.mock("@api/lib/database/queries/gamification", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateUserPointsInDB: vi.fn(async () => ({ data: null })),
}));

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;

const call = async (
  handler: Handler,
  {
    method,
    token,
    query,
    body,
  }: {
    method: RequestMethod;
    token?: string;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
  },
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query,
    body,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

const readById = (courseId: string, token?: string, extra = {}) =>
  call(courseByIdHandler, {
    method: "GET",
    token,
    query: { courseId, ...extra },
  });

const readBySlug = (slug: string, token?: string, extra = {}) =>
  call(shikshaHandler, { method: "GET", token, query: { slug, ...extra } });

const enroll = (courseId: string, learner: { id: string; token: string }) =>
  call(enrollHandler, {
    method: "POST",
    token: learner.token,
    body: { userId: learner.id, courseId },
  });

type ReadStep = { _id: string; name: string; content?: string };
const steps = (body: { data: { chapters: ReadStep[] } }) => body.data.chapters;
const withContent = (body: { data: { chapters: ReadStep[] } }) =>
  steps(body)
    .filter((step) => step.content !== undefined)
    .map((step) => step._id);

describe("Course Access (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET ||= "course-access-test-secret";
    stop = await startMongo("course_access");
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => {
    await clearCollections();
    adminEmails.clear();
  });

  it("sends no step content at all to a logged-out visitor, free or paid, by id or slug", async () => {
    const free = await makeCourse();
    const paid = await makeCourse({ price: 499 });

    for (const course of [free, paid]) {
      const byId = await readById(String(course._id));
      const bySlug = await readBySlug(course.slug);

      expect(byId.status).toBe(200);
      expect(bySlug.status).toBe(200);
      expect(withContent(byId.body)).toEqual([]);
      expect(withContent(bySlug.body)).toEqual([]);
      expect(steps(byId.body).map((s) => s.name)).toHaveLength(3);
      expect(JSON.stringify(byId.body)).not.toContain("Secret body");
      expect(JSON.stringify(bySlug.body)).not.toContain("Secret body");
    }
  });

  it("opens only Free Preview steps to an enrolled learner who hasn't bought a Paid Course", async () => {
    const paid = await makeCourse({ price: 499 });
    const learner = await seedLearner();
    expect((await enroll(String(paid._id), learner)).status).toBe(200);

    const { body } = await readById(String(paid._id), learner.token);
    const [preview, ...locked] = paid.chapters;

    expect(withContent(body)).toEqual([String(preview!._id)]);
    expect(body.data.access).toEqual({
      isEnrolled: true,
      isPaid: true,
      hasFullAccess: false,
      fullAccessReason: null,
      lockedStepIds: locked.map((step) => String(step._id)),
    });
  });

  it("opens every step to an Owner", async () => {
    const paid = await makeCourse({ price: 499 });
    const owner = await seedLearner();
    await enroll(String(paid._id), owner);
    await seedCoursePurchase(owner.id, String(paid._id));

    const { body } = await readBySlug(paid.slug, owner.token);

    expect(withContent(body)).toHaveLength(3);
    expect(body.data.access.fullAccessReason).toBe("PURCHASE");
  });

  it("keeps Full Access for a learner who enrolled while the course was free, after an admin adds a price", async () => {
    const course = await makeCourse();
    const early = await seedLearner();
    await enroll(String(course._id), early);

    const priced = await call(courseByIdHandler, {
      method: "PATCH",
      query: { courseId: String(course._id) },
      body: { price: 499, isPremium: false },
    });
    expect(priced.status).toBe(200);
    // isPremium is derived from the price, whatever the request says.
    expect((await Course.findById(course._id).lean())?.isPremium).toBe(true);

    const late = await seedLearner();
    await enroll(String(course._id), late);

    const earlyRead = await readById(String(course._id), early.token);
    const lateRead = await readById(String(course._id), late.token);

    expect(withContent(earlyRead.body)).toHaveLength(3);
    expect(earlyRead.body.data.access.fullAccessReason).toBe(
      "ENROLLED_WHILE_FREE",
    );
    expect(withContent(lateRead.body)).toEqual([
      String(course.chapters[0]!._id),
    ]);
  });

  it("keeps Full Access for an enrollment made before paid courses existed (no enrolledWhileFree)", async () => {
    const paid = await makeCourse({ price: 499 });
    const legacy = await seedLearner();
    await UserCourse.collection.insertOne({
      userId: new (await import("mongoose")).default.Types.ObjectId(legacy.id),
      courseId: paid._id,
      chapters: [],
      isCompleted: false,
    });

    const { body } = await readById(String(paid._id), legacy.token);

    expect(withContent(body)).toHaveLength(3);
    expect(body.data.access.fullAccessReason).toBe("ENROLLED_WHILE_FREE");
  });

  it("refuses to complete a Locked Step and changes nothing", async () => {
    const paid = await makeCourse({ price: 499 });
    const learner = await seedLearner();
    await enroll(String(paid._id), learner);
    const lockedId = String(paid.chapters[1]!._id);

    const locked = await call(progressHandler, {
      method: "PATCH",
      token: learner.token,
      body: {
        userId: learner.id,
        courseId: String(paid._id),
        chapterId: lockedId,
        isCompleted: true,
      },
    });
    const open = await call(progressHandler, {
      method: "PATCH",
      token: learner.token,
      body: {
        userId: learner.id,
        courseId: String(paid._id),
        chapterId: String(paid.chapters[0]!._id),
        isCompleted: true,
      },
    });

    expect(locked.status).toBe(403);
    expect(open.status).toBe(200);
    const progress = await UserCourse.findOne({ userId: learner.id }).lean();
    const completed = progress!.chapters
      .filter((chapter) => chapter.isCompleted)
      .map((chapter) => String(chapter.chapterId));
    expect(completed).toEqual([String(paid.chapters[0]!._id)]);
  });

  it("never lets a userId in the query or body change what is returned", async () => {
    const paid = await makeCourse({ price: 499 });
    const owner = await seedLearner();
    await enroll(String(paid._id), owner);
    await seedCoursePurchase(owner.id, String(paid._id));
    const learner = await seedLearner();
    await enroll(String(paid._id), learner);

    const anonymousAsOwner = await readById(String(paid._id), undefined, {
      userId: owner.id,
    });
    const learnerAsOwner = await readBySlug(paid.slug, learner.token, {
      userId: owner.id,
    });
    const completeAsOwner = await call(progressHandler, {
      method: "PATCH",
      token: learner.token,
      body: {
        userId: owner.id,
        courseId: String(paid._id),
        chapterId: String(paid.chapters[1]!._id),
        isCompleted: true,
      },
    });

    expect(withContent(anonymousAsOwner.body)).toEqual([]);
    expect(withContent(learnerAsOwner.body)).toEqual([
      String(paid.chapters[0]!._id),
    ]);
    expect(completeAsOwner.status).toBe(403);
  });

  it("lets an admin read every step of a DRAFT course", async () => {
    const draft = await makeCourse({ price: 499, status: "DRAFT" });
    const admin = await seedAdmin();
    adminEmails.add(admin.email);

    const asAdmin = await readById(String(draft._id), admin.token);
    const asAnonymous = await readById(String(draft._id));

    expect(withContent(asAdmin.body)).toHaveLength(3);
    expect(asAnonymous.status).toBe(404);
  });

  it("makes a new course's first chapter a Free Preview by default, and only the first", async () => {
    const course = await makeCourse({ chapters: [] });

    await addChapterToCourseInDB(String(course._id), {
      key: "first",
      name: "First",
      content: "one",
    });
    await addChapterToCourseInDB(String(course._id), {
      key: "second",
      name: "Second",
      content: "two",
    });
    await addChapterToCourseInDB(String(course._id), {
      key: "third",
      name: "Third",
      content: "three",
      isFreePreview: true,
    });

    const stored = await Course.findById(course._id).lean();
    expect(stored!.chapters.map((c) => [c.key, c.isFreePreview])).toEqual([
      ["first", true],
      ["second", false],
      ["third", true],
    ]);
  });

  it("marks Site Search entries premium from the price, except Free Preview chapters", async () => {
    // Stored isPremium disagrees with the price on purpose: the price decides.
    const paid = await makeCourse({
      price: 499,
      chapters: [makeChapter({ isFreePreview: true }), makeChapter()],
    });
    await Course.updateOne({ _id: paid._id }, { isPremium: false });

    const { data } = await getSearchableCoursesFromDB();
    const course = data!.find((c) => c.id === String(paid._id))!;

    expect(course.isPremium).toBe(true);
    expect(course.chapters.map((c) => c.isPremium)).toEqual([false, true]);
    expect(JSON.stringify(course)).not.toContain("Secret body");
  });
});
