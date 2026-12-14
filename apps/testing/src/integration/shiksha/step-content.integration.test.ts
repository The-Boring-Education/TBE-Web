/**
 * Step Content (integration, in-memory MongoDB): broken MDX is refused when a
 * step is saved and nothing is stored; valid MDX is stored as MDX and arrives
 * compiled in course reads, for steps the viewer can open only; the preview
 * compile route is admin-only. Covers C7 tests 6–7.
 */
import { Course, UserCourse } from "@api/lib/database/models";
import compileHandler from "@api/pages/api/v1/admin/shiksha/compile";
import chapterByIdHandler from "@api/pages/api/v1/shiksha/[courseId]/chapter/[chapterId]/index";
import bulkHandler from "@api/pages/api/v1/shiksha/[courseId]/chapter/bulk";
import chapterHandler from "@api/pages/api/v1/shiksha/[courseId]/chapter/index";
import courseByIdHandler from "@api/pages/api/v1/shiksha/[courseId]/index";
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

import { makeChapter, makeCourse, seedLearner } from "../../fixtures/shiksha";
import { adminGuardMock } from "../../test-utils/api-handler-mock";
import { clearCollections, startMongo } from "../leaderboard/mongo";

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

const VALID_MDX =
  '# Hooks\n\n<Callout type="TIP">Use **state** wisely.</Callout>';
const BROKEN_MDX = "# Hooks\n\nIntro\n\n<Quizz />";

const storedSteps = async (courseId: string) =>
  (await Course.findById(courseId).lean())!.chapters;

describe("Step Content (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET ||= "step-content-test-secret";
    stop = await startMongo("step_content");
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => {
    await clearCollections();
    adminGuardMock.mockReset();
    adminGuardMock.mockResolvedValue(true);
  });

  it("refuses to add a step with broken MDX, says where, and stores nothing", async () => {
    const course = await makeCourse({ chapters: [] });
    const courseId = String(course._id);

    const refused = await call(
      chapterHandler,
      "POST",
      { courseId },
      {
        key: "hooks",
        name: "Hooks",
        content: BROKEN_MDX,
        contentFormat: "MDX",
      },
    );

    expect(refused.status).toBe(400);
    expect(refused.body.message).toBe(
      "Line 5: Unknown component <Quizz>. Allowed: <Video>, <Callout>, <CodeTabs>, <Checklist>, <Image>, <Quiz>, <Playground>, <Diagram>",
    );
    expect(refused.body.error).toMatchObject({ line: 5 });
    expect(await storedSteps(courseId)).toEqual([]);
  });

  it("stores valid MDX as MDX, and Markdown (or no format) as Markdown", async () => {
    const course = await makeCourse({ chapters: [] });
    const courseId = String(course._id);

    const mdx = await call(
      chapterHandler,
      "POST",
      { courseId },
      {
        key: "hooks",
        name: "Hooks",
        content: VALID_MDX,
        contentFormat: "MDX",
      },
    );
    // Markdown is never compiled, so old-style content with < and { still saves.
    const markdown = await call(
      chapterHandler,
      "POST",
      { courseId },
      {
        key: "legacy",
        name: "Legacy",
        content: "if a < b { swap() }",
      },
    );

    expect(mdx.status).toBe(200);
    expect(markdown.status).toBe(200);
    expect((await storedSteps(courseId)).map((s) => s.contentFormat)).toEqual([
      "MDX",
      "MARKDOWN",
    ]);
  });

  it("refuses an unknown format", async () => {
    const course = await makeCourse({ chapters: [] });

    const refused = await call(
      chapterHandler,
      "POST",
      { courseId: String(course._id) },
      {
        key: "x",
        name: "X",
        content: "x",
        contentFormat: "HTML",
      },
    );

    expect(refused.status).toBe(400);
    expect(refused.body.message).toBe("contentFormat must be MARKDOWN or MDX");
  });

  it("refuses an update that breaks a step, including switching old Markdown to MDX, and keeps the stored step", async () => {
    // A DRAFT course: admins edit steps before publishing.
    const legacy = makeChapter({ content: "Use <b> and {curly} freely" });
    const course = await makeCourse({ status: "DRAFT", chapters: [legacy] });
    const courseId = String(course._id);
    const chapterId = String(legacy._id);

    const brokenContent = await call(
      chapterByIdHandler,
      "PATCH",
      { courseId, chapterId },
      {
        content: BROKEN_MDX,
        contentFormat: "MDX",
      },
    );
    const formatOnly = await call(
      chapterByIdHandler,
      "PATCH",
      { courseId, chapterId },
      {
        contentFormat: "MDX",
      },
    );
    const fixed = await call(
      chapterByIdHandler,
      "PATCH",
      { courseId, chapterId },
      {
        content: VALID_MDX,
        contentFormat: "MDX",
      },
    );

    expect(brokenContent.status).toBe(400);
    expect(formatOnly.status).toBe(400);
    expect(fixed.status).toBe(200);
    expect((await storedSteps(courseId))[0]).toMatchObject({
      content: VALID_MDX,
      contentFormat: "MDX",
    });
  });

  it("refuses a bulk add when any step's MDX is broken, naming the step", async () => {
    const course = await makeCourse({ chapters: [] });
    const courseId = String(course._id);

    const refused = await call(
      bulkHandler,
      "POST",
      { courseId },
      {
        chaptersData: [
          { key: "one", name: "One", content: VALID_MDX, contentFormat: "MDX" },
          {
            key: "two",
            name: "Two",
            content: BROKEN_MDX,
            contentFormat: "MDX",
          },
        ],
      },
    );

    expect(refused.status).toBe(400);
    expect(refused.body.message).toMatch(/^Chapter 2: Line 5:/);
    expect(await storedSteps(courseId)).toEqual([]);
  });

  it("sends MDX steps compiled to whoever can open them, and nothing for Locked Steps", async () => {
    const preview = makeChapter({ isFreePreview: true });
    const locked = makeChapter();
    const course = await makeCourse({
      price: 499,
      chapters: [
        { ...preview, content: VALID_MDX, contentFormat: "MDX" } as never,
        { ...locked, content: VALID_MDX, contentFormat: "MDX" } as never,
      ],
    });
    const courseId = String(course._id);
    const learner = await seedLearner();
    await UserCourse.create({
      userId: learner.id,
      courseId,
      chapters: [],
      enrolledWhileFree: false,
    });

    const read = async (token?: string) => {
      const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
        method: "GET",
        query: { courseId },
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      await courseByIdHandler(req, res);
      return res._getJSONData().data.chapters as {
        _id: string;
        compiled?: {
          ok: boolean;
          compiled?: { format: string };
          error?: { line?: number };
        };
      }[];
    };

    // Logged out: every step is locked, so nothing is compiled or sent.
    expect((await read()).every((step) => !("compiled" in step))).toBe(true);

    const [open, closed] = await read(learner.token);
    expect(open?.compiled).toMatchObject({
      ok: true,
      compiled: { format: "MDX" },
    });
    expect(closed).not.toHaveProperty("compiled");

    // Stored content that no longer compiles arrives as a per-step failure, never a 500.
    await Course.updateOne(
      { _id: course._id, "chapters._id": preview._id },
      { $set: { "chapters.$.content": BROKEN_MDX } },
    );
    const [broken] = await read(learner.token);
    expect(broken?.compiled).toMatchObject({ ok: false, error: { line: 5 } });
  });

  it("compiles a preview for admins only", async () => {
    const allowed = await call(
      compileHandler,
      "POST",
      {},
      { content: VALID_MDX, format: "MDX" },
    );
    expect(allowed.status).toBe(200);
    expect(allowed.body.data).toMatchObject({
      ok: true,
      compiled: { format: "MDX" },
    });

    adminGuardMock.mockImplementation(async (_req, res) => {
      res.status(403).json({ status: false, message: "Forbidden" });
      return false;
    });
    const refused = await call(
      compileHandler,
      "POST",
      {},
      { content: VALID_MDX, format: "MDX" },
    );
    expect(refused.status).toBe(403);
    expect(refused.body.data).toBeUndefined();
  });

  it("returns compile errors from the preview route without failing the request", async () => {
    const result = await call(
      compileHandler,
      "POST",
      {},
      { content: BROKEN_MDX, format: "MDX" },
    );
    expect(result.status).toBe(200);
    expect(result.body.data).toMatchObject({ ok: false, error: { line: 5 } });
  });
});
