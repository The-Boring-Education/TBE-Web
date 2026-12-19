/**
 * Learner Emails (integration, in-memory MongoDB): scheduled audiences, Next
 * Step, the one-Scheduled-Email-per-day rule and the resumable Scheduled Run. Only the
 * email client is faked; the clock is injected.
 */
import { envConfig } from "@api/lib/constants";
import {
  Course,
  InterviewSheet,
  LearnerEmailDelivery,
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
  signLearnerEmailToken,
} from "@api/lib/services/learnerEmails";
import previewHandler from "@api/pages/api/v1/admin/learner-emails/preview";
import communityHandler from "@api/pages/api/v1/learner-emails/community";
import runHandler from "@api/pages/api/v1/learner-emails/run";
import { LINKS } from "@tbe/constants";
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

const setSwitch = (value: boolean, key = "dailyNudges") =>
  SiteSetting.updateOne(
    { key },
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

const course = async ({
  chapters = ["Intro", "Arrays", "Graphs"],
  status = "PUBLISHED",
  name = "DSA Basics",
  slug = "dsa-basics",
} = {}) => {
  const _id = oid();
  const chapterIds = chapters.map(() => oid());
  await Course.collection.insertOne({
    _id,
    name,
    slug,
    status,
    chapters: chapters.map((title, i) => ({ _id: chapterIds[i], name: title })),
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

describe("Learner Emails: Scheduled Run (integration)", () => {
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

  describe("Community Invite", () => {
    const invite = (options: Parameters<typeof run>[0] = {}) =>
      run({ job: "COMMUNITY_INVITE", ...options });
    const state = async (id: string) =>
      (await User.findById(id).lean())?.community;

    it("selects recent signups or active learners, resumes by id and stops at four", async () => {
      await setSwitch(true, "communityInvites");
      const recent = await learner();
      const active = await learner();
      const stale = await learner();
      const joined = await learner();
      const capped = await learner();
      const optedOut = await learner();
      await User.collection.updateMany(
        {},
        { $set: { createdAt: new Date(NOW.getTime() - 730 * DAY_MS) } },
      );
      await User.collection.updateOne(
        { _id: objectId(recent) },
        { $set: { createdAt: new Date(NOW.getTime() - 10 * DAY_MS) } },
      );
      await score(active, dayKey(30));
      await score(stale, dayKey(120));
      for (const id of [joined, capped, optedOut]) await score(id, TODAY);
      await User.updateOne({ _id: joined }, { "community.joinedAt": NOW });
      await User.updateOne({ _id: capped }, { "community.invitesSent": 4 });
      await User.updateOne(
        { _id: optedOut },
        { "emailPreferences.communityInvites": false },
      );
      await User.updateOne({ _id: active }, { "community.invitesSent": 3 });

      const first = await invite({ maxSends: 1 });
      expect(first).toMatchObject({ cursor: recent, sent: 1, done: false });
      expect(await invite({ cursor: first.cursor })).toMatchObject({
        sent: 1,
        processed: 1,
        done: true,
      });
      expect(recipients()).toEqual(["l1@example.com", "l2@example.com"]);
      expect(await state(active)).toMatchObject({
        invitesSent: 4,
        lastInvitedAt: NOW,
      });
      expect(
        await invite({ now: new Date(NOW.getTime() + 7 * DAY_MS) }),
      ).toMatchObject({ sent: 1, processed: 1 });
    });

    it("counts only sends, deduplicates by IST week and shares the nudge day limit", async () => {
      const userId = await eligibleLearner();
      expect(await invite()).toMatchObject({ switchedOff: true, processed: 0 });
      expect(await invite({ dryRun: true })).toMatchObject({ sent: 1 });
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
      await setSwitch(true, "communityInvites");
      mockSendEmail.mockResolvedValueOnce({ success: false });
      expect(await invite()).toMatchObject({ failed: 1 });
      expect(await state(userId)).toBeUndefined();
      expect(await invite()).toMatchObject({ sent: 1 });
      expect(await run()).toMatchObject({
        sent: 0,
        skipped: { DAILY_LIMIT: 1 },
      });
      expect(
        await invite({ now: new Date(NOW.getTime() + DAY_MS) }),
      ).toMatchObject({ skipped: { ALREADY_SENT: 1 } });
      expect(await state(userId)).toMatchObject({
        invitesSent: 1,
        lastInvitedAt: NOW,
      });
    });

    it("previews without sending, redirects every GET and records only the first valid join", async () => {
      const userId = await eligibleLearner();
      const token = signLearnerEmailToken(userId, "community-join");
      const preview = await call(previewHandler, "GET", {
        query: { userId, kind: "COMMUNITY_INVITE" },
      });
      expect(preview._getJSONData().data.html).toContain(
        `/community?token=${token}`,
      );
      expect(mockSendEmail).not.toHaveBeenCalled();
      const join = async (query: Record<string, string>) => {
        const res = await call(communityHandler, "GET", { query });
        expect(res._getStatusCode()).toBe(302);
        expect(res._getRedirectUrl()).toBe(LINKS.whatsappCommunity);
      };
      await join({});
      await join({ token: "bad" });
      await join({ token: signLearnerEmailToken(userId, "communityInvites") });
      expect(await state(userId)).toBeUndefined();
      await join({ token });
      const joined = await state(userId);
      expect(joined?.joinedAt).toBeInstanceOf(Date);
      await join({ token });
      expect(await state(userId)).toEqual(joined);
      await setSwitch(true, "communityInvites");
      expect(await invite()).toMatchObject({ processed: 0 });
    });
  });

  describe("endpoints", () => {
    it("validates run requests", async () => {
      const post = (body: unknown) => call(runHandler, "POST", { body });
      expect(
        (await post({ job: "RETRY_FAILED" }))._getJSONData().data.switchedOff,
      ).toBe(true);
      for (const body of [
        { job: "NOPE" },
        { job: "DAILY_NUDGE", dryRun: "yes" },
        { job: "DAILY_NUDGE", maxSends: 0 },
        { job: "DAILY_NUDGE", maxSends: 1.5 },
        { job: "DAILY_NUDGE", cursor: "not-an-id" },
      ]) {
        expect((await post(body))._getStatusCode()).toBe(400);
      }
      expect((await call(runHandler, "GET"))._getStatusCode()).toBe(405);
      expect(
        (await post({ job: "COMMUNITY_INVITE" }))._getJSONData().data
          .switchedOff,
      ).toBe(true);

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
