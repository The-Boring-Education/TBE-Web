import { signCoursePreview } from "@api/lib/auth/jwt";
import { updateACourseInDB } from "@api/lib/database/queries/shiksha";
import { loadCourseForViewer } from "@api/lib/services/shiksha/courseAccess";
import { normalizeLandingWrite } from "@api/lib/validation/shiksha";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type {
  GetServerSidePropsContext,
  NextApiRequest,
  NextApiResponse,
} from "next";
import { createMocks } from "node-mocks-http";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  previewProps,
  staticLandingProps,
} from "../../../../platform/src/lib/courseLanding";
import revalidate from "../../../../platform/src/pages/api/revalidate-course";

const mocks = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn() }));
vi.mock("@api/lib/database", () => ({ findCourseForReadFromDB: mocks.find }));
vi.mock("@api/lib/database/models", () => ({
  Course: {
    findById: async () => ({ slug: "js" }),
    findByIdAndUpdate: mocks.update,
  },
}));
vi.mock("@api/lib/database/queries/gamification", () => ({
  updateUserPointsInDB: vi.fn(),
}));
vi.mock("@api/lib/utils/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn() },
}));

const paid = {
  _id: "id",
  name: "JS",
  slug: "js",
  price: 499,
  status: "PUBLISHED",
  liveOn: "2020-01-01",
  chapters: [
    {
      _id: "intro",
      name: "Intro",
      content: "secret body",
      compiled: "private tree",
      isFreePreview: true,
    },
  ],
};
const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  vi.stubEnv("COURSE_REVALIDATE_SECRET", "test-only");
  vi.stubEnv("NEXT_PUBLIC_PLATFORM_URL", "https://platform.test");
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.clearAllMocks();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

const staticPage = () => staticLandingProps({ params: { courseSlug: "js" } });

describe("Course ISR", () => {
  it.each([true, false])(
    "excludes every private mini project field (preview: %s)",
    async (isFreePreview) => {
      const project = {
        _id: "project",
        name: "Task board",
        type: "MINI_PROJECT",
        isOptional: false,
        durationMinutes: 40,
        isFreePreview,
        content: "private brief",
        requirements: ["private checklist"],
        starterRepoUrl: "https://github.com/private/starter",
        solutionUrl: "https://private.test/solution",
        compiled: { tree: "private source" },
        submission: { repoUrl: "private" },
      };
      server.use(
        http.get("*/shiksha", () =>
          HttpResponse.json({
            status: true,
            data: { ...paid, chapters: [project] },
          }),
        ),
      );
      const props = await staticPage();
      expect(props).toMatchObject({
        props: {
          course: {
            chapters: [
              {
                _id: "project",
                name: "Task board",
                type: "MINI_PROJECT",
                isOptional: false,
                durationMinutes: 40,
                isFreePreview,
              },
            ],
            access: { lockedStepIds: ["project"] },
          },
        },
      });
      expect(JSON.stringify(props)).not.toMatch(
        /"content"|requirements|starterRepoUrl|solutionUrl|private|compiled|submission/,
      );
    },
  );

  it("uses no credentials and publishes only safe step fields, even if the API over-returns", async () => {
    server.use(
      http.get("*/shiksha", ({ request }) => {
        expect(request.headers.get("authorization")).toBeNull();
        expect(request.headers.get("x-course-preview")).toBeNull();
        return HttpResponse.json({
          status: true,
          data: {
            ...paid,
            featuredCoupon: { code: "DYNAMIC" },
            meta: "private",
          },
        });
      }),
    );
    const result = await staticPage();
    expect(result).toMatchObject({
      revalidate: 600,
      props: { course: { access: { lockedStepIds: ["intro"] } } },
    });
    expect(JSON.stringify(result)).not.toMatch(
      /secret body|private|DYNAMIC|compiled/,
    );
  });

  it.each([
    null,
    { ...paid, status: "DRAFT" },
    { ...paid, liveOn: "2099-01-01" },
  ])("does not publish unavailable course %#", async (data) => {
    server.use(
      http.get("*/shiksha", () => HttpResponse.json({ status: !!data, data })),
    );
    expect(await staticPage()).toMatchObject({ notFound: true });
  });

  it.each([undefined, "wrong", "test-only"])(
    "checks the secret before revalidating: %s",
    async (secret) => {
      const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
        method: "POST",
        headers: secret ? { "x-revalidate-secret": secret } : {},
        body: { slug: "js" },
      });
      res.revalidate = vi.fn();
      await revalidate(req, res);
      expect(res.statusCode).toBe(secret === "test-only" ? 200 : 401);
      if (secret === "test-only")
        expect(res.revalidate).toHaveBeenCalledWith("/shiksha/js");
      else expect(res.revalidate).not.toHaveBeenCalled();
    },
  );

  it("validates admin writes, bumps the version and tolerates revalidation failure", async () => {
    expect(
      normalizeLandingWrite({
        contentVersion: 4,
        theme: "bad",
        landing: { hero: { tagline: 1 } },
      }),
    ).toHaveLength(3);
    const received = vi.fn();
    server.use(
      http.post(
        "https://platform.test/api/revalidate-course",
        async ({ request }) => {
          received(
            request.headers.get("x-revalidate-secret"),
            await request.json(),
          );
          return HttpResponse.error();
        },
      ),
    );
    mocks.update.mockResolvedValue(paid);
    const result = await updateACourseInDB({
      courseId: "id",
      updatedData: { theme: "sunset" },
    });
    expect(result.data).toEqual(paid);
    expect(mocks.update).toHaveBeenCalledWith(
      "id",
      expect.objectContaining({ $inc: { contentVersion: 1 } }),
      { new: true },
    );
    expect(received).toHaveBeenCalledWith("test-only", { slug: "js" });
  });
});

describe("Private preview", () => {
  it("opens a draft landing and every step only for the signed course", async () => {
    mocks.find.mockResolvedValue({ data: { ...paid, status: "DRAFT" } });
    const token = signCoursePreview("id");
    const read = (previewToken: string) =>
      loadCourseForViewer({
        slug: "js",
        viewer: { userId: null, isAdmin: false, previewToken },
      });
    server.use(
      http.get("*/shiksha*", async ({ request }) => {
        const { data } = await read(
          request.headers.get("x-course-preview") ?? "",
        );
        return HttpResponse.json({ status: !!data, data });
      }),
    );
    const setHeader = vi.fn();
    const context = {
      res: { setHeader },
      params: { courseSlug: "js", courseId: "id" },
      query: { token, preview: token },
    } as unknown as GetServerSidePropsContext;
    const landing = await previewProps(context, "landing");
    expect(landing).toMatchObject({
      props: {
        seoMeta: { robots: "noindex, nofollow" },
        course: { access: { lockedStepIds: [] } },
      },
    });
    expect(JSON.stringify(landing)).not.toContain("secret body");
    expect(setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      "private, no-store",
    );
    expect(setHeader).toHaveBeenCalledWith("X-Robots-Tag", "noindex, nofollow");
    expect(await previewProps(context, "learn")).toMatchObject({
      props: { course: { chapters: [{ content: "secret body" }] } },
    });
    expect(await read(signCoursePreview("other"))).toMatchObject({
      notFound: true,
    });
    expect(await read(token + "x")).toMatchObject({ notFound: true });
    vi.useFakeTimers();
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(await read(token)).toMatchObject({ notFound: true });
  });
});
