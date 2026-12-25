import {
  Certificate,
  Course,
  PointEvent,
  UserCourse,
} from "@api/lib/database/models";
import { ensureAdminAccess } from "@api/middleware/admin";
import learners from "@api/pages/api/v1/admin/shiksha/[courseId]/learners";
import certificate from "@api/pages/api/v1/certificate/index";
import patch from "@api/pages/api/v1/shiksha/[courseId]/chapter/[chapterId]/index";
import bulk from "@api/pages/api/v1/shiksha/[courseId]/chapter/bulk";
import create from "@api/pages/api/v1/shiksha/[courseId]/chapter/index";
import read from "@api/pages/api/v1/shiksha/[courseId]/index";
import complete from "@api/pages/api/v1/user/shiksha/course";
import submit from "@api/pages/api/v1/user/shiksha/course/submission";
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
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
  makeMiniProject,
  seedAdmin,
  seedCoursePurchase,
  seedLearner,
} from "../../fixtures/shiksha";
import { adminGuardMock } from "../../test-utils/api-handler-mock";
import { clearCollections, startMongo } from "../leaderboard/mongo";

const admins = vi.hoisted(() => new Set<string>());
vi.mock("@api/middleware/requestLogger", async () => ({
  withApiHandler: (await import("../../test-utils/api-handler-mock"))
    .withApiHandlerMock,
}));
vi.mock("@api/lib/services/admin-cache", () => ({
  isAdminEmail: async (email: string) => admins.has(email),
}));

const call = async (
  handler: NextApiHandler,
  method: RequestMethod,
  token = "",
  body = {},
  query: Record<string, string> = {},
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query,
    body,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  await handler(req, res);
  return {
    status: res._getStatusCode(),
    json: () => res._getJSONData(),
    text: res._getData(),
  };
};

const repoUrl = "https://github.com/learner/timer";
const liveUrl = "https://example.org/live";
const setup = async (price?: number) => {
  const project = makeMiniProject({ isOptional: false, key: "timer" });
  const chapter = makeChapter();
  const course = await makeCourse({
    price,
    steps: [chapter, project, makeMiniProject()],
  });
  const courseId = String(course._id);
  const learner = await seedLearner();
  await UserCourse.create({
    userId: learner.id,
    courseId,
    enrolledWhileFree: !price,
    chapters: course.chapters.map((step) => ({ chapterId: step._id })),
  });
  const stepId = String(project._id);
  const chapterId = String(chapter._id);
  const { token } = learner;
  return {
    learner,
    courseId,
    stepId,
    chapterId,
    token,
    get: async () =>
      (await call(read, "GET", token, {}, { courseId })).json().data,
    put: (extra = {}) =>
      call(submit, "PUT", token, { courseId, stepId, repoUrl, ...extra }),
    mark: (id = chapterId, isCompleted = true) =>
      call(complete, "PATCH", token, { courseId, chapterId: id, isCompleted }),
    issue: (userId?: string) =>
      call(certificate, "POST", token, {
        type: "SHIKSHA",
        programId: courseId,
        userId,
        userName: "Not me",
      }),
  };
};

describe("Mini Projects with real auth, enrollment and ledger", () => {
  let stop: () => Promise<void>;
  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET ||= "project-test-secret";
    stop = await startMongo("mini_projects");
    await Certificate.syncIndexes();
  }, 180000);
  afterAll(async () => stop?.(), 30000);
  beforeEach(async () => {
    admins.clear();
    adminGuardMock.mockImplementation(ensureAdminAccess);
    await clearCollections();
  });

  it("records the first build and only awards 30 once across edits, keeping first submission time", async () => {
    const { get, put, stepId, learner } = await setup();
    const before = (await get()).chapters[1];
    expect(before.compiled.ok).toBe(true);
    expect(before).not.toHaveProperty("solutionUrl");
    expect(before).not.toHaveProperty("submission");
    const first = await put({ liveUrl });
    expect(first.status).toBe(200);
    expect(first.json().gamification.pointsEarned).toBe(30);
    const after = (await get()).chapters[1];
    expect(after).toMatchObject({
      isCompleted: true,
      solutionUrl: "https://example.org/timer",
      submission: { repoUrl, liveUrl },
    });
    const edit = await put({ repoUrl: `${repoUrl}-new` });
    expect(edit.status).toBe(200);
    expect(edit.json().gamification).toBeFalsy();
    const updated = (await get()).chapters[1].submission;
    expect(updated.submittedAt).toBe(after.submission.submittedAt);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(
      Date.parse(after.submission.updatedAt),
    );
    expect(updated.repoUrl).toBe(`${repoUrl}-new`);
    expect(updated.liveUrl).toBeUndefined();
    const events = await PointEvent.find({
      userId: learner.id,
      itemId: stepId,
    }).lean();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actionType: "COMPLETE_COURSE_MINI_PROJECT",
      points: 30,
      countedForLeaderboard: true,
    });
  });

  it("serializes racing builds of a newly inserted project and concurrent certificate requests", async () => {
    const { learner, mark, put, issue, stepId } = await setup();
    await UserCourse.updateOne(
      { userId: learner.id },
      { $pull: { chapters: { chapterId: stepId } } },
    );
    const builds = await Promise.all([put(), put({ liveUrl })]);
    expect(builds.map((result) => result.status)).toEqual([200, 200]);
    expect(
      builds.filter(
        (result) => result.json().gamification?.pointsEarned === 30,
      ),
    ).toHaveLength(1);
    expect(builds[0]!.json().data.submission.submittedAt).toBe(
      builds[1]!.json().data.submission.submittedAt,
    );
    await mark();
    const certificates = await Promise.all([issue(), issue()]);
    expect(certificates.map((result) => result.status)).toEqual([200, 200]);
    expect(await Certificate.countDocuments()).toBe(1);
    expect(
      await PointEvent.countDocuments({
        actionType: "COMPLETE_COURSE_CERTIFICATE",
      }),
    ).toBe(1);
  });

  it("rejects wrong step types and invalid links without updating anything", async () => {
    const { mark, put, chapterId, stepId } = await setup();
    expect((await mark(stepId)).status).toBe(400);
    expect((await put({ stepId: chapterId })).status).toBe(400);
    for (const invalid of [
      "https://example.org/a/b",
      "http://github.com/a/b",
      "https://github.com/a",
      "https://github.com/a/b/c",
      `${repoUrl}${"a".repeat(300)}`,
    ]) {
      expect((await put({ repoUrl: invalid })).status).toBe(400);
    }
    expect((await put({ liveUrl: "http://example.org" })).status).toBe(400);
    expect(await PointEvent.countDocuments()).toBe(0);
  });

  it("redacts locked projects and rejects writes", async () => {
    const { get, put } = await setup(499);
    const step = (await get()).chapters[1];
    expect(step.type).toBe("MINI_PROJECT");
    for (const key of [
      "requirements",
      "starterRepoUrl",
      "solutionUrl",
      "content",
      "compiled",
    ])
      expect(step).not.toHaveProperty(key);
    expect((await put()).status).toBe(403);
  });

  it("only certifies the verified learner after required work; skipping a project and repeating earns one certificate", async () => {
    const { mark, put, courseId, issue, learner } = await setup();
    const other = await seedLearner();
    expect(
      (
        await call(certificate, "POST", "", {
          type: "SHIKSHA",
          programId: courseId,
        })
      ).status,
    ).toBe(401);
    expect((await mark()).status).toBe(200);
    await UserCourse.updateOne({ userId: learner.id }, { isCompleted: true });
    expect((await issue(other.id)).status).toBe(403);
    expect(await Certificate.countDocuments()).toBe(0);
    expect((await put()).status).toBe(200);
    const issued = await issue(other.id);
    expect(issued.status).toBe(200);
    expect(issued.json().data.userId).toBe(learner.id);
    expect(issued.json().data.userName).not.toBe("Not me");
    expect((await issue()).json().data._id).toBe(issued.json().data._id);
    expect(await Certificate.countDocuments()).toBe(1);
    expect(await Certificate.countDocuments({ userId: other.id })).toBe(0);
    expect(
      await PointEvent.countDocuments({
        actionType: "COMPLETE_COURSE_CERTIFICATE",
        points: 50,
      }),
    ).toBe(1);
    expect((await mark(undefined, false)).status).toBe(200);
    expect((await issue()).status).toBe(403);
  });

  it("returns the issued certificate and finish counts on later reads, including a skipped project built afterwards", async () => {
    const { get, mark, issue, put } = await setup();
    await mark();
    await put({ liveUrl });
    const id = (await issue()).json().data._id;
    expect(id).toBeTruthy();
    const finished = await get();
    expect(finished).toMatchObject({
      isCompleted: true,
      certificateId: id,
      progress: {
        completedRequired: 2,
        totalRequired: 2,
        projectsBuilt: 1,
        projectsTotal: 2,
      },
    });
    expect(finished.chapters[1].submission).toMatchObject({ repoUrl, liveUrl });
    expect(finished.chapters[2]).not.toHaveProperty("submission");
    await put({ stepId: finished.chapters[2]._id });
    expect(await get()).toMatchObject({
      isCompleted: true,
      certificateId: id,
      progress: { projectsBuilt: 2 },
    });
  });

  it("guards learner data and CSV with real admin auth and reports purchase, legacy and preview access", async () => {
    const { courseId, token, put, learner } = await setup(499);
    const admin = await seedAdmin();
    admins.add(admin.email);
    await seedCoursePurchase(learner.id, courseId);
    expect((await put({ liveUrl })).status).toBe(200);
    const early = await seedLearner();
    const preview = await seedLearner();
    await UserCourse.create({ userId: early.id, courseId });
    await UserCourse.create({
      userId: preview.id,
      courseId,
      enrolledWhileFree: false,
    });
    const list = (jwt: string, format = "json") =>
      call(learners, "GET", jwt, {}, { courseId, format });
    expect((await list("")).status).toBe(401);
    expect((await list(token, "csv")).status).toBe(403);
    const rows = (await list(admin.token)).json().data;
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          email: early.email,
          fullAccessReason: "ENROLLED_WHILE_FREE",
        }),
        expect.objectContaining({
          email: preview.email,
          fullAccessReason: null,
        }),
        expect.objectContaining({
          email: learner.email,
          fullAccessReason: "PURCHASE",
          progress: {
            completedRequired: 1,
            totalRequired: 2,
            projectsBuilt: 1,
            projectsTotal: 2,
          },
          projects: expect.arrayContaining([
            expect.objectContaining({
              submission: expect.objectContaining({ repoUrl, liveUrl }),
            }),
          ]),
        }),
      ]),
    );
    const csv = (await list(admin.token, "csv")).text;
    expect(csv.split("\r\n")[0]).toContain(
      '"name","email","enrolledAt","fullAccessReason","completedRequired","totalRequired","projectsBuilt","projectsTotal","timer.repoUrl","timer.liveUrl"',
    );
    expect(csv).toContain(`"${repoUrl}","${liveUrl}"`);
  });

  it("validates create, bulk and partial edits and reserves default preview for the first Chapter", async () => {
    const admin = await seedAdmin();
    admins.add(admin.email);
    const course = await makeCourse({ steps: [] });
    const query = { courseId: String(course._id) };
    const step = makeMiniProject();
    for (const invalid of [
      { requirements: [] },
      { requirements: Array(21).fill("x") },
      { requirements: ["x".repeat(201)] },
      { starterRepoUrl: "https://example.org/start" },
      { solutionUrl: "http://example.org" },
    ]) {
      expect(
        (
          await call(
            create,
            "POST",
            admin.token,
            { ...step, ...invalid },
            query,
          )
        ).status,
      ).toBe(400);
    }
    expect(
      (
        await call(
          bulk,
          "POST",
          admin.token,
          { chaptersData: [step, makeMiniProject({ requirements: [] })] },
          query,
        )
      ).status,
    ).toBe(400);
    expect((await call(create, "POST", admin.token, step, query)).status).toBe(
      200,
    );
    expect(
      (await call(create, "POST", admin.token, makeChapter(), query)).status,
    ).toBe(200);
    const stored = await Course.findById(course._id).lean();
    expect(
      (await call(read, "GET", admin.token, {}, query)).json().data.chapters[0]
        .solutionUrl,
    ).toBe(step.solutionUrl);
    expect(stored?.chapters[0]).toMatchObject({
      type: "MINI_PROJECT",
      isOptional: true,
      isFreePreview: false,
    });
    expect(stored?.chapters[1]?.isFreePreview).toBe(true);
    const target = { ...query, chapterId: step.key };
    expect(
      (await call(patch, "PATCH", admin.token, { requirements: [""] }, target))
        .status,
    ).toBe(400);
    expect(
      (
        await call(
          patch,
          "PATCH",
          admin.token,
          { isOptional: false, solutionUrl: "" },
          target,
        )
      ).status,
    ).toBe(200);
    const edited = (await Course.findById(course._id).lean())?.chapters[0];
    expect(edited?.isOptional).toBe(false);
    expect(edited?.solutionUrl).toBeUndefined();
  });
});
