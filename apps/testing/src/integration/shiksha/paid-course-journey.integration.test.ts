// @vitest-environment node
import { Readable } from "node:stream";

import { Coupon, UserCourse } from "@api/lib/database/models";
import {
  __setAdminCacheForTests,
  invalidateAdminCache,
} from "@api/lib/services/admin-cache";
import {
  cashfreeGateway,
  signCashfreeWebhook,
} from "@api/lib/services/payment/cashfree";
import reorder from "@api/pages/api/v1/admin/content-order";
import coupons from "@api/pages/api/v1/admin/coupon/index";
import attach from "@api/pages/api/v1/admin/shiksha/[courseId]/coupons/index";
import learners from "@api/pages/api/v1/admin/shiksha/[courseId]/learners";
import certificate from "@api/pages/api/v1/certificate/index";
import checkout from "@api/pages/api/v1/payment/create-order";
import status from "@api/pages/api/v1/payment/order-status";
import webhook from "@api/pages/api/v1/payment/webhook";
import addStep from "@api/pages/api/v1/shiksha/[courseId]/chapter/index";
import course from "@api/pages/api/v1/shiksha/[courseId]/index";
import courses from "@api/pages/api/v1/shiksha/index";
import complete from "@api/pages/api/v1/user/shiksha/course";
import submit from "@api/pages/api/v1/user/shiksha/course/submission";
import enroll from "@api/pages/api/v1/user/shiksha/enroll";
import { calculateGatewayFee } from "@tbe/utils";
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

import { seedAdmin, seedLearner } from "../../fixtures/shiksha";
import { clearCollections, startMongo } from "../leaderboard/mongo";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_PLATFORM_URL = "https://platform.test";
  process.env.CASHFREE_SECRET_KEY = "journey-test-only";
  process.env.EMAIL_SERVICE_URL = "";
  process.env.EMAIL_API_KEY = "";
  delete process.env.PAYMENT_GATEWAY;
});
vi.mock("@api/lib/utils/cors", () => ({ cors: vi.fn() }));
vi.mock("@api/lib/utils/logger", () => ({
  logger: {
    request: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;
type Actor = Awaited<ReturnType<typeof seedLearner>>;
const call = async (
  handler: Handler,
  method: RequestMethod,
  actor: Actor | null,
  body: Record<string, unknown> = {},
  query: Record<string, string> = {},
  expected = 200,
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    body,
    query,
    headers: actor ? { authorization: `Bearer ${actor.token}` } : {},
  });
  await handler(req, res);
  expect(res._getStatusCode(), res._getData()).toBe(expected);
  const result = res._getJSONData();
  return handler === submit ? result : result.data;
};

const deliver = async (orderId: string) => {
  const raw = JSON.stringify({
    data: {
      order: { order_id: orderId },
      payment: { payment_status: "SUCCESS" },
    },
  });
  const timestamp = String(Date.now());
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
    headers: {
      "x-webhook-timestamp": timestamp,
      "x-webhook-signature": signCashfreeWebhook(
        raw,
        timestamp,
        "journey-test-only",
      ),
    },
  });
  const stream = Object.assign(Readable.from([Buffer.from(raw)]), req);
  await webhook(stream, res);
  expect(res._getStatusCode(), res._getData()).toBe(200);
};

describe("Paid course journey", () => {
  let stop: () => Promise<void>;
  let admin: Actor;
  let learner: Actor;
  let courseId: string;
  const create = vi.spyOn(cashfreeGateway, "createCheckout");
  const outcome = vi.spyOn(cashfreeGateway, "fetchOrderOutcome");

  beforeAll(async () => {
    stop = await startMongo("paid_course_journey");
    await UserCourse.syncIndexes();
  }, 60_000);
  afterAll(async () => {
    vi.restoreAllMocks();
    invalidateAdminCache();
    await stop?.();
  });
  beforeEach(async () => {
    create.mockClear().mockImplementation(async ({ orderId }) => ({
      ok: true as const,
      paymentSessionId: orderId,
      paymentLink: `https://pay.test/${orderId}`,
    }));
    outcome.mockResolvedValue("SUCCESS");
    await clearCollections();
    admin = await seedAdmin();
    learner = await seedLearner();
    __setAdminCacheForTests([admin.email]);
  });

  const read = (actor: Actor | null) =>
    call(course, "GET", actor, {}, { courseId });
  const update = (patch: Record<string, unknown>) =>
    call(course, "PATCH", admin, patch, { courseId });
  const enrollFree = () =>
    call(enroll, "POST", learner, { userId: learner.id, courseId });
  const finish = (chapterId: string, expected = 200) =>
    call(
      complete,
      "PATCH",
      learner,
      { userId: learner.id, courseId, chapterId, isCompleted: true },
      {},
      expected,
    );
  const issue = () =>
    call(certificate, "POST", learner, {
      type: "SHIKSHA",
      userId: learner.id,
      programId: courseId,
    });
  const order = (couponCode?: string, expected = 200) =>
    call(
      checkout,
      "POST",
      learner,
      {
        productType: "SHIKSHA",
        productId: courseId,
        customerName: "Learner",
        customerEmail: learner.email,
        couponCode,
      },
      {},
      expected,
    );
  const check = (orderId: string) =>
    call(status, "GET", learner, {}, { orderId });
  const draft = async (price = 499, projects = false) => {
    const created = await call(courses, "POST", admin, {
      name: "Journey",
      slug: "journey",
      description: "From preview to certificate",
      coverImageURL: "https://example.org/course.png",
      liveOn: "2024-01-01",
      roadmap: "Frontend",
      difficultyLevel: "Beginner",
      price,
      compareAtPrice: price ? 999 : 0,
    });
    courseId = created._id;
    for (const key of projects
      ? ["one", "required", "two", "three", "optional"]
      : ["one", "two"]) {
      const project = key === "required" || key === "optional";
      await call(
        addStep,
        "POST",
        admin,
        {
          key,
          name: key,
          content: `# Build ${key}`,
          contentFormat: "MDX",
          isFreePreview: key === "one",
          ...(project && {
            type: "MINI_PROJECT",
            requirements: ["Make a commit"],
            isOptional: key === "optional",
          }),
        },
        { courseId },
      );
    }
    const ids: string[] = (await read(admin)).chapters.map(
      (step: { _id: string }) => step._id,
    );
    if (projects) {
      const [one, project, two, three, optional] = ids;
      await call(reorder, "PATCH", admin, {
        contentType: "course-chapters",
        parentId: courseId,
        previousIds: ids,
        orderedIds: [one, two, project, three, optional],
      });
    }
    return ids;
  };
  const offer = (free = false, applicableProducts = [courseId]) =>
    call(
      coupons,
      "POST",
      admin,
      {
        code: "LAUNCH",
        description: "Launch",
        applicableProducts,
        expiryDate: new Date(Date.now() + 86400000).toISOString(),
        ...(free
          ? { discountType: "PERCENT", discountPercentage: 100 }
          : { discountType: "FLAT", discountAmount: 400 }),
      },
      {},
      201,
    );

  it("takes a preview learner from an advertised offer through purchase, project submission and certification", async () => {
    const [one, project, two, three, optional] = await draft(499, true);
    const coupon = await offer(false, ["other"]);
    await call(attach, "POST", admin, { couponId: coupon._id }, { courseId });
    await update({ featuredCouponId: coupon._id, status: "PUBLISHED" });
    const landing = await read(null);
    expect(landing.featuredCoupon).toMatchObject({
      code: "LAUNCH",
      finalAmount: 99,
    });
    expect(landing.chapters.map((step: { _id: string }) => step._id)).toEqual([
      one,
      two,
      project,
      three,
      optional,
    ]);
    for (const step of landing.chapters) {
      expect(step).not.toHaveProperty("content");
      expect(step).not.toHaveProperty("compiled");
    }
    await enrollFree();
    const preview = await read(learner);
    expect(preview.chapters[0].content).toBe("# Build one");
    expect(preview.chapters[1]).not.toHaveProperty("content");
    await finish(two, 403);
    const { orderId } = await order("LAUNCH");
    // Course orders charge the gateway fee on top of the ₹99 offer price.
    const charged = 99 + calculateGatewayFee(99);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: charged }),
    );
    await deliver(orderId);
    expect(await check(orderId)).toMatchObject({
      amount: charged,
      paymentStatus: "SUCCESS",
    });
    const purchased = await read(learner);
    expect(purchased.access.fullAccessReason).toBe("PURCHASE");
    expect(purchased.chapters[1].content).toBe("# Build two");
    for (const id of [one, two, three]) await finish(id);
    const repoUrl = "https://github.com/learner/journey";
    const submission = { courseId, stepId: project, repoUrl };
    const first = await call(submit, "PUT", learner, submission);
    expect(first.gamification.pointsEarned).toBe(30);
    const edit = await call(submit, "PUT", learner, submission);
    expect(edit.gamification).toBeFalsy();
    expect(await issue()).toHaveProperty("_id");
    const finished = await read(learner);
    expect(finished.progress).toMatchObject({
      completedRequired: 4,
      totalRequired: 4,
      projectsBuilt: 1,
      projectsTotal: 2,
    });
    const report = await call(learners, "GET", admin, {}, { courseId });
    expect(report).toMatchObject([
      {
        email: learner.email,
        fullAccessReason: "PURCHASE",
        progress: { projectsBuilt: 1, projectsTotal: 2 },
        projects: [{ submission: { repoUrl } }, { stepId: optional }],
      },
    ]);
  });

  it("opens a free course and awards a certificate", async () => {
    const ids = await draft(0);
    await update({ status: "PUBLISHED" });
    await enrollFree();
    expect((await read(learner)).access.lockedStepIds).toEqual([]);
    for (const id of ids) await finish(id);
    expect(await issue()).toHaveProperty("_id");
  });

  it("honors the original enrollment when a free course becomes paid", async () => {
    await draft(0);
    await update({ status: "PUBLISHED" });
    await enrollFree();
    await update({ price: 499, compareAtPrice: 999 });
    expect((await read(learner)).access.fullAccessReason).toBe(
      "ENROLLED_WHILE_FREE",
    );
    await order(undefined, 409);
    expect(create).not.toHaveBeenCalled();
  });

  it("settles a 100% coupon before returning and never calls the gateway", async () => {
    await draft();
    await update({ status: "PUBLISHED" });
    await offer(true);
    const result = await order("LAUNCH");
    expect(result.free).toBe(true);
    expect(await check(result.orderId)).toMatchObject({
      paymentStatus: "SUCCESS",
      amount: 0,
    });
    expect((await read(learner)).access.fullAccessReason).toBe("PURCHASE");
    expect(create).not.toHaveBeenCalled();
  });

  it.each(["replay", "late"])(
    "counts one enrollment and use on a %s webhook",
    async (variant) => {
      await draft();
      await update({ status: "PUBLISHED" });
      await offer();
      const { orderId } = await order("LAUNCH");
      if (variant === "late")
        expect((await check(orderId)).paymentStatus).toBe("SUCCESS");
      else await deliver(orderId);
      await deliver(orderId);
      expect(
        await UserCourse.countDocuments({ userId: learner.id, courseId }),
      ).toBe(1);
      expect((await Coupon.findOne({ code: "LAUNCH" }))?.currentUsage).toBe(1);
    },
  );
});
