/**
 * Learner Emails S4 (integration, in-memory MongoDB): the Daily Nudge audience, Next
 * Step, the one-Scheduled-Email-per-day rule and the resumable Scheduled Run. Only the
 * email client is faked; the clock is injected.
 */
import { envConfig } from "@api/lib/constants";
import {
  Course,
  InterviewSheet,
  LearnerEmailDelivery,
  Payment,
  PeriodScore,
  SiteSetting,
  User,
  UserCourse,
  UserSheet,
} from "@api/lib/database/models";
import {
  resolveNextSteps,
  runLearnerEmailJob,
  sendLearnerEmail,
} from "@api/lib/services/learnerEmails";
import previewHandler from "@api/pages/api/v1/admin/learner-emails/preview";
import runHandler from "@api/pages/api/v1/learner-emails/run";
import { getPeriodKey } from "@tbe/utils/leaderboard";
import mongoose from "mongoose";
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

import { clearCollections, ist, oid, startMongo } from "../leaderboard/mongo";

const mockSendEmail = vi.fn();
vi.mock("@api/lib/services/client", () => ({
  emailClient: { sendEmail: (...args: unknown[]) => mockSendEmail(...args) },
}));

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));

const NOW = ist("2026-12-14T19:00:00");
const TODAY = "2026-12-14";
const DAY_MS = 24 * 60 * 60 * 1000;
const dayKey = (daysAgo: number, from = NOW) =>
  getPeriodKey("DAILY", new Date(from.getTime() - daysAgo * DAY_MS));
const at = (iso: string) => ist(iso);
const objectId = (id: string) => new mongoose.Types.ObjectId(id);

const setSwitch = (value: boolean) =>
  SiteSetting.updateOne(
    { key: "dailyNudges" },
    { $set: { value, updatedBy: { id: "admin", email: "admin@tbe.dev" } } },
    { upsert: true },
  );

let learnerCount = 0;
const learner = async (name = `Learner ${learnerCount + 1}`) => {
  learnerCount += 1;
  const _id = oid();
  await User.collection.insertOne({
    _id,
    name,
    email: `l${learnerCount}@example.com`,
  });
  return _id.toString();
};

const score = (userId: string, periodKey: string, value = 10) =>
  PeriodScore.create({
    type: "DAILY",
    periodKey,
    userId,
    score: value,
    reachedAt: NOW,
  });

type StepSeed =
  | string
  | {
      name: string;
      type?: "CHAPTER" | "MINI_PROJECT";
      isOptional?: boolean;
      isFreePreview?: boolean;
    };

const course = async ({
  chapters = ["Intro", "Arrays", "Graphs"] as StepSeed[],
  status = "PUBLISHED",
  name = "DSA Basics",
  slug = "dsa-basics",
  price,
}: {
  chapters?: StepSeed[];
  status?: string;
  name?: string;
  slug?: string;
  price?: number;
} = {}) => {
  const _id = oid();
  const chapterIds = chapters.map(() => oid());
  await Course.collection.insertOne({
    _id,
    name,
    slug,
    status,
    ...(price === undefined ? {} : { price }),
    chapters: chapters.map((step, i) => ({
      _id: chapterIds[i],
      ...(typeof step === "string" ? { name: step } : step),
    })),
  });
  return { id: _id, chapterIds };
};

const enroll = (
  userId: string,
  courseId: unknown,
  chapters: { chapterId: unknown; isCompleted: boolean; updatedAt?: Date }[],
  updatedAt = at("2026-12-10T10:00:00"),
) =>
  UserCourse.collection.insertOne({
    userId: objectId(userId),
    courseId,
    chapters,
    isCompleted: false,
    updatedAt,
  });

/** An eligible learner: learned yesterday and has one chapter done in a fresh course. */
const eligibleLearner = async (name?: string) => {
  const userId = await learner(name);
  await score(userId, dayKey(1));
  const c = await course();
  await enroll(userId, c.id, [
    { chapterId: c.chapterIds[0], isCompleted: true },
    { chapterId: c.chapterIds[1], isCompleted: false },
  ]);
  return userId;
};

const run = (
  overrides: Partial<Parameters<typeof runLearnerEmailJob>[0]> = {},
) => runLearnerEmailJob({ job: "DAILY_NUDGE", now: NOW, ...overrides });

const recipients = () =>
  mockSendEmail.mock.calls.map((call) => call[0].to_email).sort();

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;
const call = async (
  handler: Handler,
  method: RequestMethod,
  { body, query }: { body?: unknown; query?: Record<string, string> } = {},
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    body: body as Record<string, unknown>,
    query,
  });
  await handler(req, res);
  return res;
};

describe("Learner Emails: Daily Nudge (integration)", () => {
  let stop: () => Promise<void>;
  const originalEnv = { ...envConfig };

  beforeAll(async () => {
    stop = await startMongo("learner_emails_daily_nudge");
  }, 180_000);

  afterAll(async () => {
    Object.assign(envConfig, originalEnv);
    await stop?.();
  }, 30_000);

  beforeEach(async () => {
    await clearCollections();
    learnerCount = 0;
    Object.assign(envConfig, {
      NEXTAUTH_SECRET: "learner-emails-signing-secret-0123456789",
      API_URL: "https://api.example.com/api/v1",
      PLATFORM_URL: "https://www.example.com",
      LEARNER_EMAIL_RECIPIENTS: "*",
    });
    mockSendEmail.mockReset().mockResolvedValue({ success: true });
    await setSwitch(true);
  });

  describe("audience", () => {
    it("includes learners who learned in the previous 7 IST days but not today", async () => {
      const yesterday = await eligibleLearner("Yesterday");
      const sevenAgo = await eligibleLearner("Seven Ago");
      await PeriodScore.updateOne(
        { userId: sevenAgo },
        { periodKey: dayKey(7) },
      );
      const eightAgo = await eligibleLearner("Eight Ago");
      await PeriodScore.updateOne(
        { userId: eightAgo },
        { periodKey: dayKey(8) },
      );
      const learnedToday = await eligibleLearner("Today");
      await score(learnedToday, TODAY);
      const zero = await eligibleLearner("Zero");
      await PeriodScore.updateOne({ userId: zero }, { score: 0 });
      const negative = await eligibleLearner("Negative");
      await PeriodScore.updateOne({ userId: negative }, { score: -5 });

      const summary = await run();

      expect(summary).toMatchObject({ processed: 2, sent: 2, done: true });
      const sentTo = mockSendEmail.mock.calls.map((c) => c[0].to_name).sort();
      expect(sentTo).toEqual(["Seven Ago", "Yesterday"]);
      expect([yesterday, sevenAgo].sort()).toContain(summary.cursor);
    });

    it("counts distinct days learned in the window", async () => {
      const userId = await eligibleLearner("Priya Sharma");
      await score(userId, dayKey(3));
      await score(userId, dayKey(9));

      await run();

      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      const email = mockSendEmail.mock.calls[0][0];
      expect(email.subject).toBe(
        "Priya, your next step in DSA Basics is waiting",
      );
      expect(email.html_content).toContain("2 of the last 7 days");
    });
  });

  describe("Next Step", () => {
    it("is the first unfinished chapter in the course's order, not the enrollment's", async () => {
      const userId = await learner();
      const c = await course({ chapters: ["Intro", "Arrays", "Graphs"] });
      await enroll(userId, c.id, [
        { chapterId: c.chapterIds[2], isCompleted: false },
        { chapterId: c.chapterIds[1], isCompleted: false },
        { chapterId: c.chapterIds[0], isCompleted: true },
      ]);

      const step = (await resolveNextSteps([userId])).get(userId);

      expect(step).toMatchObject({
        itemType: "COURSE",
        itemName: "DSA Basics",
        stepId: String(c.chapterIds[1]),
        stepTitle: "Arrays",
        done: 1,
        total: 3,
        url: `https://www.example.com/shiksha/dsa-basics/learn?chapterId=${c.chapterIds[1]}`,
      });
    });

    it("picks the item with the most recent progress and links questions with the shared slug", async () => {
      const userId = await learner();
      const c = await course();
      await enroll(userId, c.id, [
        {
          chapterId: c.chapterIds[0],
          isCompleted: true,
          updatedAt: at("2026-12-12T09:00:00"),
        },
      ]);
      const sheetId = oid();
      const questionIds = [oid(), oid(), oid()];
      await InterviewSheet.collection.insertOne({
        _id: sheetId,
        name: "JS Interview",
        slug: "js-interview",
        questions: [
          { _id: questionIds[0], title: "What is hoisting?" },
          { _id: questionIds[1], title: "What is a closure?" },
          { _id: questionIds[2], title: "Event loop" },
        ],
      });
      await UserSheet.collection.insertOne({
        userId: objectId(userId),
        sheetId,
        questions: [
          {
            questionId: questionIds[0],
            isCompleted: true,
            updatedAt: at("2026-12-13T21:00:00"),
          },
        ],
      });

      expect((await resolveNextSteps([userId])).get(userId)).toMatchObject({
        itemType: "INTERVIEW_SHEET",
        stepTitle: "What is a closure?",
        done: 1,
        total: 3,
        url: "https://www.example.com/interview-prep/js-interview?question=what-is-a-closure",
      });

      // Legacy chapters without times fall back to the enrollment's update time.
      await UserCourse.collection.updateOne(
        { userId: objectId(userId) },
        {
          $unset: { "chapters.0.updatedAt": 1 },
          $set: { updatedAt: at("2026-12-14T08:00:00") },
        },
      );
      expect((await resolveNextSteps([userId])).get(userId)?.itemType).toBe(
        "COURSE",
      );
    });

    it("walks required Course Steps only, counting a Mini Project done once it has a submission", async () => {
      const userId = await learner();
      const c = await course({
        chapters: [
          "Intro",
          { name: "Optional reading", isOptional: true },
          { name: "Build a todo app", type: "MINI_PROJECT" },
          { name: "Build an API", type: "MINI_PROJECT", isOptional: false },
          "Wrap-up",
        ],
      });
      await enroll(userId, c.id, [
        { chapterId: c.chapterIds[0], isCompleted: true },
      ]);

      expect((await resolveNextSteps([userId])).get(userId)).toMatchObject({
        stepId: String(c.chapterIds[3]),
        stepTitle: "Build an API",
        done: 1,
        total: 3,
      });

      await UserCourse.collection.updateOne(
        { userId: objectId(userId) },
        {
          $push: {
            chapters: {
              chapterId: c.chapterIds[3],
              isCompleted: true,
              submission: { repoUrl: "https://github.com/qa/api" },
            },
          } as never,
        },
      );

      expect((await resolveNextSteps([userId])).get(userId)).toMatchObject({
        stepTitle: "Wrap-up",
        done: 2,
        total: 3,
      });
    });

    it("skips a Paid Course whose Next Step is a Locked Step for the learner", async () => {
      const userId = await learner();
      const paid = await course({
        price: 499,
        chapters: [
          { name: "Intro", isFreePreview: true },
          { name: "Preview two", isFreePreview: true },
          "Locked chapter",
        ],
      });
      const enrollPaid = (
        chapters: { chapterId: unknown; isCompleted: boolean }[],
      ) =>
        UserCourse.collection.insertOne({
          userId: objectId(userId),
          courseId: paid.id,
          chapters,
          isCompleted: false,
          enrolledWhileFree: false,
          updatedAt: at("2026-12-10T10:00:00"),
        });
      const nextStep = async () =>
        (await resolveNextSteps([userId])).get(userId);

      // The next step is a Free Preview, so the nudge can still send them there.
      await enrollPaid([{ chapterId: paid.chapterIds[0], isCompleted: true }]);
      expect(await nextStep()).toMatchObject({ stepTitle: "Preview two" });

      // Once the next step is locked, the course is no longer a candidate.
      await UserCourse.collection.updateOne(
        { userId: objectId(userId) },
        {
          $push: {
            chapters: { chapterId: paid.chapterIds[1], isCompleted: true },
          } as never,
        },
      );
      expect(await nextStep()).toBeUndefined();

      // An Owner has Full Access, so the locked chapter is their Next Step.
      await Payment.collection.insertOne({
        user: objectId(userId),
        productId: String(paid.id),
        productType: "SHIKSHA",
        status: "SUCCESS",
      });
      expect(await nextStep()).toMatchObject({ stepTitle: "Locked chapter" });

      // So does a learner who enrolled while the course was free.
      await Payment.deleteMany({});
      await UserCourse.collection.updateOne(
        { userId: objectId(userId) },
        { $set: { enrolledWhileFree: true } },
      );
      expect(await nextStep()).toMatchObject({ stepTitle: "Locked chapter" });
    });

    it("skips finished items, unstarted enrollments and unpublished courses", async () => {
      const userId = await eligibleLearner();
      await UserCourse.deleteMany({});
      const finished = await course({ chapters: ["Only"] });
      await enroll(userId, finished.id, [
        { chapterId: finished.chapterIds[0], isCompleted: true },
      ]);
      const unstarted = await course();
      await enroll(userId, unstarted.id, [
        { chapterId: unstarted.chapterIds[0], isCompleted: false },
      ]);
      const draft = await course({ status: "DRAFT" });
      await enroll(userId, draft.id, [
        { chapterId: draft.chapterIds[0], isCompleted: true },
      ]);

      expect((await resolveNextSteps([userId])).has(userId)).toBe(false);
      expect(await run()).toMatchObject({
        processed: 1,
        sent: 0,
        skipped: { NO_NEXT_STEP: 1 },
        done: true,
      });
      expect(mockSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("one Scheduled Email per IST day", () => {
    it("returns ALREADY_SENT for a second nudge and DAILY_LIMIT after another kind", async () => {
      const userId = await eligibleLearner();
      const nextStep = (await resolveNextSteps([userId])).get(userId)!;
      const nudge = (now = NOW) =>
        sendLearnerEmail({
          kind: "DAILY_NUDGE",
          userId,
          context: { dayKey: TODAY, daysLearned: 1, nextStep },
          now,
        });

      expect(await nudge()).toEqual({
        status: "SENT",
        key: `DAILY_NUDGE:${userId}:${TODAY}`,
      });
      expect(await nudge(at("2026-12-14T23:59:00"))).toEqual({
        status: "SKIPPED",
        reason: "ALREADY_SENT",
      });
      const row = await LearnerEmailDelivery.findOne({}).lean();
      expect(row).toMatchObject({ scheduledDay: TODAY, status: "SENT" });
      expect(row?.expiresAt?.getTime()).toBe(NOW.getTime() + 180 * DAY_MS);

      await LearnerEmailDelivery.create({
        key: `COMMUNITY_INVITE:${userId}:2026-W51`,
        kind: "COMMUNITY_INVITE",
        userId,
        status: "SENT",
        context: {},
        scheduledDay: dayKey(-1),
      });
      expect(await nudge(at("2026-12-15T19:00:00"))).toEqual({
        status: "SKIPPED",
        reason: "DAILY_LIMIT",
      });
    });
  });

  describe("Scheduled Run", () => {
    it("resumes from the cursor without duplicates and respects maxSends", async () => {
      for (let i = 0; i < 7; i++) await eligibleLearner();

      const first = await run({ maxSends: 3 });
      expect(first).toMatchObject({ processed: 3, sent: 3, done: false });
      const second = await run({ cursor: first.cursor });
      expect(second).toMatchObject({ processed: 4, sent: 4, done: true });

      expect(mockSendEmail).toHaveBeenCalledTimes(7);
      expect(new Set(recipients()).size).toBe(7);
      expect(await run()).toMatchObject({
        sent: 0,
        skipped: { ALREADY_SENT: 7 },
        done: true,
      });
    });

    it("stops starting new learners once the time budget is spent", async () => {
      for (let i = 0; i < 8; i++) await eligibleLearner();

      const summary = await run({ timeBudgetMs: 0 });

      expect(summary).toMatchObject({ processed: 5, sent: 5, done: false });
      expect(summary.cursor).toEqual(expect.stringMatching(/^[a-f\d]{24}$/));
    });

    it("dry-runs read-only, even with the switch off, reporting ledger conflicts", async () => {
      const fresh = await eligibleLearner();
      const nudged = await eligibleLearner();
      const invited = await eligibleLearner();
      await LearnerEmailDelivery.create([
        {
          key: `DAILY_NUDGE:${nudged}:${TODAY}`,
          kind: "DAILY_NUDGE",
          userId: nudged,
          status: "SENT",
          context: {},
          scheduledDay: TODAY,
        },
        {
          key: `COMMUNITY_INVITE:${invited}:2026-W51`,
          kind: "COMMUNITY_INVITE",
          userId: invited,
          status: "SENT",
          context: {},
          scheduledDay: TODAY,
        },
      ]);
      await setSwitch(false);

      expect(await run({ dryRun: true })).toMatchObject({
        dryRun: true,
        switchedOff: false,
        processed: 3,
        sent: 1,
        skipped: { ALREADY_SENT: 1, DAILY_LIMIT: 1 },
        done: true,
      });
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(2);
      expect(fresh).toBeTruthy();

      expect(await run()).toMatchObject({
        switchedOff: true,
        processed: 0,
        done: true,
      });
      expect(mockSendEmail).not.toHaveBeenCalled();
    });

    it("releases rejected nudges so a re-run sends them, but never retries timeouts", async () => {
      const rejected = await eligibleLearner("Rejected");
      const timedOut = await eligibleLearner("Timed Out");
      mockSendEmail.mockImplementation(async ({ to_name }) =>
        to_name === "Rejected"
          ? { success: false, error: "quota" }
          : { success: false, error: "timeout", timedOut: true },
      );

      expect(await run()).toMatchObject({ failed: 2, sent: 0 });
      expect(
        await LearnerEmailDelivery.exists({ userId: rejected }),
      ).toBeNull();
      expect(
        await LearnerEmailDelivery.findOne({ userId: timedOut }).lean(),
      ).toMatchObject({ status: "FAILED", failure: { reason: "TIMEOUT" } });

      mockSendEmail.mockReset().mockResolvedValue({ success: true });
      expect(await run()).toMatchObject({
        sent: 1,
        skipped: { ALREADY_SENT: 1 },
      });
      expect(mockSendEmail.mock.calls[0][0].to_name).toBe("Rejected");
    });
  });

  describe("endpoints", () => {
    it("validates run requests", async () => {
      const post = (body: unknown) => call(runHandler, "POST", { body });
      for (const body of [
        { job: "COMMUNITY_INVITE" },
        { job: "NOPE" },
        { job: "DAILY_NUDGE", dryRun: "yes" },
        { job: "DAILY_NUDGE", maxSends: 0 },
        { job: "DAILY_NUDGE", maxSends: 1.5 },
        { job: "DAILY_NUDGE", cursor: "not-an-id" },
      ]) {
        expect((await post(body))._getStatusCode()).toBe(400);
      }
      expect((await call(runHandler, "GET"))._getStatusCode()).toBe(405);

      await setSwitch(false);
      const res = await post({ job: "DAILY_NUDGE" });
      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData().data).toEqual({
        job: "DAILY_NUDGE",
        dryRun: false,
        switchedOff: true,
        processed: 0,
        sent: 0,
        failed: 0,
        skipped: {},
        cursor: null,
        done: true,
      });
    });

    it("previews a Daily Nudge, or 422 without a Next Step", async () => {
      const realNow = new Date();
      const userId = await eligibleLearner("Priya Sharma");
      await PeriodScore.updateOne(
        { userId },
        { periodKey: dayKey(1, realNow) },
      );
      const nobody = await learner();
      const preview = (id: string) =>
        call(previewHandler, "GET", {
          query: { kind: "DAILY_NUDGE", userId: id },
        });

      const res = await preview(userId);
      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData().data).toMatchObject({
        subject: "Priya, your next step in DSA Basics is waiting",
      });
      expect(res._getJSONData().data.html).toContain("1 of the last 7 days");
      expect((await preview(nobody))._getStatusCode()).toBe(422);
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });
  });
});
