/**
 * Learner Emails (integration, in-memory MongoDB): Completion Emails and retries go
 * through the real Sender, Delivery Ledger, Site Setting and Email Preferences. Only
 * the email client is faked.
 */
import { signAccessToken } from "@api/lib/auth/jwt";
import { envConfig } from "@api/lib/constants";
import {
  Course,
  InterviewSheet,
  LearnerEmailDelivery,
  SiteSetting,
  User,
  UserCourse,
  UserSheet,
} from "@api/lib/database/models";
import {
  runLearnerEmailJob,
  sendLearnerEmail,
  signLearnerEmailToken,
} from "@api/lib/services/learnerEmails";
import previewHandler from "@api/pages/api/v1/admin/learner-emails/preview";
import unsubscribeHandler from "@api/pages/api/v1/learner-emails/unsubscribe";
import interviewPrepHandler from "@api/pages/api/v1/user/interview-prep";
import sheetHandler from "@api/pages/api/v1/user/interview-prep/sheet";
import chapterHandler from "@api/pages/api/v1/user/shiksha/course";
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

import { clearCollections, oid, startMongo } from "../leaderboard/mongo";

const mockSendEmail = vi.fn();
vi.mock("@api/lib/services/client", () => ({
  emailClient: { sendEmail: (...args: unknown[]) => mockSendEmail(...args) },
}));

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));

const PRIYA_ID = oid();
const PRIYA = PRIYA_ID.toString();
const COURSE_ID = oid();
const OTHER_COURSE_ID = oid();
const CHAPTERS = [oid(), oid()];

const courseContext = (id = COURSE_ID.toString()) => ({
  item: {
    type: "COURSE" as const,
    id,
    name: "DSA <script>Basics</script>",
    slug: "dsa-basics",
  },
});
const send = (
  overrides: Partial<Parameters<typeof sendLearnerEmail>[0]> = {},
) =>
  sendLearnerEmail({
    kind: "COMPLETION_EMAIL",
    userId: PRIYA,
    context: courseContext(),
    ...overrides,
  });

const keyFor = (courseId = COURSE_ID.toString()) =>
  `COMPLETION_EMAIL:${PRIYA}:COURSE:${courseId}`;

const setSwitch = (value: boolean) =>
  SiteSetting.updateOne(
    { key: "completionEmails" },
    { $set: { value, updatedBy: { id: "admin", email: "admin@tbe.dev" } } },
    { upsert: true },
  );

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
  return res;
};

let priyaToken = "";
const toggle = (
  chapterId: unknown,
  isCompleted: boolean,
  courseId = COURSE_ID,
) =>
  call(chapterHandler, {
    method: "PATCH",
    token: priyaToken,
    body: {
      userId: PRIYA,
      courseId: String(courseId),
      chapterId: String(chapterId),
      isCompleted,
    },
  });

const preferences = async () =>
  (await User.collection.findOne({ _id: PRIYA_ID })) as {
    emailPreferences?: Record<string, boolean>;
    leaderboard?: { emails?: boolean };
  };

describe("Learner Emails: Completion Emails (integration)", () => {
  let stop: () => Promise<void>;
  const originalEnv = { ...envConfig };

  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET ||= "learner-emails-test-secret";
    priyaToken = signAccessToken({
      sub: PRIYA,
      email: "priya@example.com",
      name: "Priya Sharma",
    });
    stop = await startMongo("learner_emails_completion");
  }, 180_000);

  afterAll(async () => {
    Object.assign(envConfig, originalEnv);
    await stop?.();
  }, 30_000);

  beforeEach(async () => {
    await clearCollections();
    Object.assign(envConfig, {
      NEXTAUTH_SECRET: "learner-emails-signing-secret-0123456789",
      API_URL: "https://api.example.com/api/v1",
      PLATFORM_URL: "https://www.example.com",
      LEARNER_EMAIL_RECIPIENTS: "*",
    });
    mockSendEmail.mockReset().mockResolvedValue({ success: true });
    await User.collection.insertOne({
      _id: PRIYA_ID,
      name: "Priya Sharma",
      email: "priya@example.com",
    });
    const chapters = CHAPTERS.map((_id) => ({ _id, name: "Chapter" }));
    await Course.collection.insertMany([
      {
        _id: COURSE_ID,
        name: "DSA <script>Basics</script>",
        slug: "dsa-basics",
        chapters,
      },
      { _id: OTHER_COURSE_ID, name: "Git", slug: "git", chapters },
    ]);
    await UserCourse.collection.insertMany(
      [COURSE_ID, OTHER_COURSE_ID].map((courseId) => ({
        userId: PRIYA_ID,
        courseId,
        chapters: CHAPTERS.map((chapterId) => ({
          chapterId,
          isCompleted: false,
        })),
        isCompleted: false,
      })),
    );
    await setSwitch(true);
  });

  describe("retry failed completions", () => {
    const now = new Date("2026-12-19T13:30:00Z");
    const hour = 60 * 60 * 1000;
    const retry = (
      options: Partial<Parameters<typeof runLearnerEmailJob>[0]> = {},
    ) => runLearnerEmailJob({ job: "RETRY_FAILED", now, ...options });
    const failed = (overrides: Record<string, unknown> = {}) => ({
      _id: oid(),
      key: keyFor(),
      kind: "COMPLETION_EMAIL",
      userId: PRIYA_ID,
      context: courseContext(),
      status: "FAILED",
      attempts: 1,
      failure: { reason: "REJECTED" },
      createdAt: new Date(now.getTime() - hour),
      ...overrides,
    });
    const row = () => LearnerEmailDelivery.findOne({ key: keyFor() }).lean();

    it("replays the stored course and sheet contexts and resumes by delivery id", async () => {
      const course = failed();
      const sheetId = String(oid());
      await LearnerEmailDelivery.collection.insertMany([
        course,
        failed({
          key: `COMPLETION_EMAIL:${PRIYA}:INTERVIEW_SHEET:${sheetId}`,
          context: {
            item: {
              type: "INTERVIEW_SHEET",
              id: sheetId,
              name: "SQL",
              slug: "sql",
            },
          },
          failure: { reason: "ERROR" },
          createdAt: new Date(now.getTime() - 24 * hour),
        }),
      ]);
      const first = await retry({ maxSends: 1 });
      expect(first).toMatchObject({
        sent: 1,
        cursor: String(course._id),
        done: false,
      });
      expect(await row()).toMatchObject({
        status: "SENT",
        attempts: 2,
        sentAt: now,
      });
      expect(await row()).not.toHaveProperty("failure");
      expect(await retry({ cursor: first.cursor })).toMatchObject({
        sent: 1,
        done: true,
      });
      expect(mockSendEmail.mock.calls[1][0].subject).toContain("SQL");
      expect(await retry()).toMatchObject({ processed: 0 });
    });

    it("only reclaims the same failed attempt once across concurrent runs", async () => {
      await LearnerEmailDelivery.collection.insertOne(failed());
      await Promise.all([retry(), retry()]);
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(await row()).toMatchObject({ status: "SENT", attempts: 2 });
    });

    it("records another rejection and stops at three total attempts", async () => {
      await LearnerEmailDelivery.collection.insertOne(failed());
      mockSendEmail.mockResolvedValue({ success: false, error: "rejected" });
      expect(await retry()).toMatchObject({ failed: 1 });
      expect(await row()).toMatchObject({
        status: "FAILED",
        attempts: 2,
        failure: { reason: "REJECTED" },
      });
      expect(await retry()).toMatchObject({ failed: 1 });
      expect(await retry()).toMatchObject({ processed: 0 });
      expect(mockSendEmail).toHaveBeenCalledTimes(2);
    });

    it("does not retry a timed-out attempt, expired row, scheduled email, claim or success", async () => {
      await LearnerEmailDelivery.collection.insertMany([
        failed(),
        failed({
          key: "old",
          createdAt: new Date(now.getTime() - 24 * hour - 1),
        }),
        failed({ key: "daily", kind: "DAILY_NUDGE" }),
        failed({ key: "sent", status: "SENT" }),
        failed({ key: "claimed", status: "CLAIMED" }),
      ]);
      mockSendEmail.mockResolvedValueOnce({ success: false, timedOut: true });
      expect(await retry()).toMatchObject({ processed: 1, failed: 1 });
      expect(await row()).toMatchObject({
        attempts: 2,
        failure: { reason: "TIMEOUT" },
      });
      expect(await retry()).toMatchObject({ processed: 0 });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    it("keeps dry runs and skips read-only and rechecks delivery permissions", async () => {
      await LearnerEmailDelivery.collection.insertOne(failed());
      const original = await row();
      await setSwitch(false);
      expect(await retry()).toMatchObject({ switchedOff: true, processed: 0 });
      expect(await retry({ dryRun: true })).toMatchObject({ sent: 1 });
      await setSwitch(true);
      Object.assign(envConfig, { LEARNER_EMAIL_RECIPIENTS: "" });
      expect(await retry()).toMatchObject({ skipped: { NOT_ALLOWLISTED: 1 } });
      Object.assign(envConfig, { LEARNER_EMAIL_RECIPIENTS: "*" });
      await User.updateOne(
        { _id: PRIYA_ID },
        { "emailPreferences.completionEmails": false },
      );
      expect(await retry()).toMatchObject({ skipped: { UNSUBSCRIBED: 1 } });
      await User.deleteOne({ _id: PRIYA_ID });
      expect(await retry()).toMatchObject({ skipped: { NO_EMAIL: 1 } });
      expect(await row()).toEqual(original);
      expect(mockSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("through the chapter toggle", () => {
    it("emails once when the last chapter is ticked, never again for that course", async () => {
      const first = await toggle(CHAPTERS[0], true);
      expect(first._getStatusCode()).toBe(200);
      expect(mockSendEmail).not.toHaveBeenCalled();

      const finishing = await toggle(CHAPTERS[1], true);
      expect(finishing._getStatusCode()).toBe(200);
      expect(finishing._getJSONData()).toMatchObject({
        status: true,
        data: { isCompleted: true },
      });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(mockSendEmail.mock.calls[0][0]).toMatchObject({
        to_email: "priya@example.com",
        from_name: "TBE",
        subject: "🏆 You finished DSA <script>Basics</script>!",
      });

      const row = await LearnerEmailDelivery.findOne({ key: keyFor() }).lean();
      expect(row).toMatchObject({
        status: "SENT",
        kind: "COMPLETION_EMAIL",
        attempts: 1,
      });
      expect(row?.expiresAt).toBeUndefined();
      expect(row?.sentAt).toBeInstanceOf(Date);

      // Un-tick, re-tick and double clicks never send a second email for this course.
      await toggle(CHAPTERS[1], false);
      await Promise.all([toggle(CHAPTERS[1], true), toggle(CHAPTERS[1], true)]);
      expect(mockSendEmail).toHaveBeenCalledTimes(1);

      // Finishing a different course sends one for that course.
      await toggle(CHAPTERS[0], true, OTHER_COURSE_ID);
      await toggle(CHAPTERS[1], true, OTHER_COURSE_ID);
      expect(mockSendEmail).toHaveBeenCalledTimes(2);
      expect(await LearnerEmailDelivery.countDocuments()).toBe(2);
    });

    it("keeps the toggle's normal response when the email service rejects", async () => {
      mockSendEmail.mockResolvedValue({ success: false, error: "quota" });
      await toggle(CHAPTERS[0], true);
      const res = await toggle(CHAPTERS[1], true);

      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData()).toMatchObject({ status: true });
      expect(
        await LearnerEmailDelivery.findOne({ key: keyFor() }).lean(),
      ).toMatchObject({
        status: "FAILED",
        failure: { reason: "REJECTED", message: "quota" },
      });
    });

    it("waits for every course chapter on a legacy enrollment with no chapter rows", async () => {
      await UserCourse.collection.updateOne(
        { userId: PRIYA_ID, courseId: COURSE_ID },
        { $set: { chapters: [] } },
      );

      const first = await toggle(CHAPTERS[0], true);
      expect(first._getStatusCode()).toBe(200);
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);

      await toggle(CHAPTERS[1], true);
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    it("never backfills a course finished while the switch was off", async () => {
      await setSwitch(false);
      await toggle(CHAPTERS[0], true);
      await toggle(CHAPTERS[1], true);
      await setSwitch(true);
      await toggle(CHAPTERS[0], false);

      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });
  });

  describe("sendLearnerEmail", () => {
    it("sends once and returns ALREADY_SENT for the same course afterwards", async () => {
      expect(await send()).toEqual({ status: "SENT", key: keyFor() });
      expect(await send()).toEqual({
        status: "SKIPPED",
        reason: "ALREADY_SENT",
      });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    it("lets exactly one of two concurrent sends through", async () => {
      const outcomes = await Promise.all([send(), send()]);
      expect(outcomes.map((o) => o.status).sort()).toEqual(["SENT", "SKIPPED"]);
      expect(outcomes).toContainEqual({
        status: "SKIPPED",
        reason: "ALREADY_SENT",
      });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    it("skips without a ledger row when switched off or unsubscribed", async () => {
      await setSwitch(false);
      expect(await send()).toEqual({
        status: "SKIPPED",
        reason: "SWITCHED_OFF",
      });

      await setSwitch(true);
      await User.collection.updateOne(
        { _id: PRIYA_ID },
        { $set: { "emailPreferences.completionEmails": false } },
      );
      expect(await send()).toEqual({
        status: "SKIPPED",
        reason: "UNSUBSCRIBED",
      });

      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });

    it("skips learners without an email address", async () => {
      await User.collection.updateOne(
        { _id: PRIYA_ID },
        { $unset: { email: 1 } },
      );
      expect(await send()).toEqual({ status: "SKIPPED", reason: "NO_EMAIL" });
      expect(await send({ userId: oid().toString() })).toEqual({
        status: "SKIPPED",
        reason: "NO_EMAIL",
      });
    });

    it.each([
      ["unset", "", "NOT_ALLOWLISTED"],
      ["a list without the learner", "a@tbe.com, b@tbe.com", "NOT_ALLOWLISTED"],
      ["a list with the learner", "a@tbe.com,  PRIYA@Example.com ", "SENT"],
      ["*", "*", "SENT"],
    ])(
      "applies the recipient guard when it is %s",
      async (_label, value, expected) => {
        envConfig.LEARNER_EMAIL_RECIPIENTS = value;
        const outcome = await send();
        expect(
          outcome.status === "SKIPPED" ? outcome.reason : outcome.status,
        ).toBe(expected);
        expect(await LearnerEmailDelivery.countDocuments()).toBe(
          expected === "SENT" ? 1 : 0,
        );
      },
    );

    it.each([
      ["rejects", { success: false, error: "bad address" }, "REJECTED"],
      [
        "times out",
        { success: false, error: "timeout", timedOut: true },
        "TIMEOUT",
      ],
    ])(
      "records FAILED when the email client %s",
      async (_label, response, reason) => {
        mockSendEmail.mockResolvedValue(response);
        expect(await send()).toEqual({
          status: "FAILED",
          key: keyFor(),
          reason,
        });
        expect(
          await LearnerEmailDelivery.findOne({ key: keyFor() }).lean(),
        ).toMatchObject({
          status: "FAILED",
          failure: { reason },
        });
      },
    );

    it("records FAILED / ERROR when the email client throws, and still resolves", async () => {
      mockSendEmail.mockRejectedValue(new Error("socket hang up"));
      await expect(send()).resolves.toEqual({
        status: "FAILED",
        key: keyFor(),
        reason: "ERROR",
      });
      expect(
        await LearnerEmailDelivery.findOne({ key: keyFor() }).lean(),
      ).toMatchObject({
        status: "FAILED",
        failure: { reason: "ERROR", message: "socket hang up" },
      });
    });

    it("renders a dry run without claiming or sending, even when switched off", async () => {
      await setSwitch(false);
      expect(await send({ dryRun: true })).toEqual({
        status: "DRY_RUN",
        key: keyFor(),
        subject: "🏆 You finished DSA <script>Basics</script>!",
      });
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });
  });

  describe("unsubscribe", () => {
    const unsubscribe = (token: string, method: RequestMethod = "GET") =>
      call(unsubscribeHandler, { method, query: { token } });

    it("turns off one Email Preference without a login", async () => {
      const res = await unsubscribe(
        signLearnerEmailToken(PRIYA, "completionEmails"),
        "POST",
      );
      expect(res._getStatusCode()).toBe(200);
      expect(res.getHeader("Cache-Control")).toBe("no-store");
      expect(res._getData()).toContain("Completion Emails");
      expect(res._getData()).toContain("https://www.example.com/user/profile");
      expect(res._getData()).toContain(
        "Unsubscribe from all TBE learner emails",
      );
      expect((await preferences()).emailPreferences).toEqual({
        completionEmails: false,
      });
    });

    it("turns off every Learner Email and leaderboard emails for an all token", async () => {
      const res = await unsubscribe(signLearnerEmailToken(PRIYA, "all"));
      expect(res._getStatusCode()).toBe(200);
      expect(res._getData()).not.toContain(
        "Unsubscribe from all TBE learner emails",
      );
      expect(await preferences()).toMatchObject({
        emailPreferences: {
          completionEmails: false,
          dailyNudges: false,
          communityInvites: false,
        },
        leaderboard: { emails: false },
      });
    });

    it("changes nothing for tampered or wrong-scope tokens", async () => {
      const token = signLearnerEmailToken(PRIYA, "completionEmails");
      const [encoded, , sig] = token.split(".");
      for (const bad of [
        `${encoded}.all.${sig}`,
        signLearnerEmailToken(PRIYA, "community-join"),
        "garbage",
      ]) {
        const res = await unsubscribe(bad);
        expect(res._getStatusCode()).toBe(400);
        expect(res._getData()).toContain("Link not valid");
      }
      expect((await preferences()).emailPreferences).toBeUndefined();
      expect((await unsubscribe(token, "PUT"))._getStatusCode()).toBe(405);
    });
  });

  describe("interview sheets", () => {
    const SHEET_ID = oid();
    const OTHER_SHEET_ID = oid();
    const QUESTIONS = [oid(), oid()];
    const sheetKey = (sheetId = SHEET_ID) =>
      `COMPLETION_EMAIL:${PRIYA}:INTERVIEW_SHEET:${sheetId}`;

    const tick = (
      questionId: unknown,
      isCompleted: boolean,
      { sheetId = SHEET_ID, handler = sheetHandler as Handler } = {},
    ) =>
      call(handler, {
        method: "PATCH",
        token: priyaToken,
        body: {
          userId: PRIYA,
          sheetId: String(sheetId),
          questionId: String(questionId),
          isCompleted,
        },
      });

    const enroll = (sheetId: unknown, questionIds: unknown[]) =>
      UserSheet.collection.insertOne({
        userId: PRIYA_ID,
        sheetId,
        questions: questionIds.map((questionId) => ({
          questionId,
          isCompleted: false,
        })),
      });

    beforeEach(async () => {
      await InterviewSheet.collection.insertMany(
        [SHEET_ID, OTHER_SHEET_ID].map((_id, i) => ({
          _id,
          name: i ? "System Design" : "Top 50 <b>DSA</b>",
          slug: i ? "system-design" : "top-50-dsa",
          questions: QUESTIONS.map((q) => ({ _id: q, title: "Q" })),
        })),
      );
    });

    it("emails once when the last question is ticked, never again for that sheet", async () => {
      await enroll(SHEET_ID, QUESTIONS);
      await tick(QUESTIONS[0], true);
      expect(mockSendEmail).not.toHaveBeenCalled();

      const res = await tick(QUESTIONS[1], true);
      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData()).toMatchObject({ status: true });
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(mockSendEmail.mock.calls[0][0]).toMatchObject({
        subject: "🎯 You finished Top 50 <b>DSA</b>!",
      });
      expect(mockSendEmail.mock.calls[0][0].html_content).toContain(
        "https://www.example.com/interview-prep/top-50-dsa",
      );
      expect(
        await LearnerEmailDelivery.findOne({ key: sheetKey() }).lean(),
      ).toMatchObject({ status: "SENT" });

      await tick(QUESTIONS[1], false);
      await tick(QUESTIONS[1], true);
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(
        await sendLearnerEmail({
          kind: "COMPLETION_EMAIL",
          userId: PRIYA,
          context: {
            item: {
              type: "INTERVIEW_SHEET",
              id: String(SHEET_ID),
              name: "Top 50",
              slug: "top-50-dsa",
            },
          },
        }),
      ).toEqual({ status: "SKIPPED", reason: "ALREADY_SENT" });
    });

    it("also sends from the interview-prep question toggle", async () => {
      await enroll(OTHER_SHEET_ID, QUESTIONS);
      const options = {
        sheetId: OTHER_SHEET_ID,
        handler: interviewPrepHandler as Handler,
      };
      await tick(QUESTIONS[0], true, options);
      const res = await tick(QUESTIONS[1], true, options);

      expect(res._getStatusCode()).toBe(200);
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      expect(
        await LearnerEmailDelivery.exists({ key: sheetKey(OTHER_SHEET_ID) }),
      ).toBeTruthy();
    });

    it("sends nothing when the learner's progress misses some of the sheet's questions", async () => {
      await enroll(SHEET_ID, [QUESTIONS[0]]);
      const res = await tick(QUESTIONS[0], true);

      expect(res._getStatusCode()).toBe(200);
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });

    it("sends one email each for a course and a sheet the same learner finishes", async () => {
      await enroll(SHEET_ID, QUESTIONS);
      await toggle(CHAPTERS[0], true);
      await toggle(CHAPTERS[1], true);
      await tick(QUESTIONS[0], true);
      await tick(QUESTIONS[1], true);

      expect(mockSendEmail).toHaveBeenCalledTimes(2);
      expect(
        (await LearnerEmailDelivery.find().lean()).map((row) => row.key).sort(),
      ).toEqual([keyFor(), sheetKey()].sort());
    });

    it("previews the sheet variant from sheetId", async () => {
      const preview = (query: Record<string, string>) =>
        call(previewHandler, { method: "GET", query });
      const res = await preview({
        kind: "COMPLETION_EMAIL",
        userId: PRIYA,
        sheetId: String(SHEET_ID),
      });

      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData().data).toMatchObject({
        subject: "🎯 You finished Top 50 <b>DSA</b>!",
      });
      expect(
        (
          await preview({
            kind: "COMPLETION_EMAIL",
            userId: PRIYA,
            sheetId: String(SHEET_ID),
            courseId: String(COURSE_ID),
          })
        )._getStatusCode(),
      ).toBe(400);
      expect(
        (
          await preview({
            kind: "COMPLETION_EMAIL",
            userId: PRIYA,
            sheetId: String(oid()),
          })
        )._getStatusCode(),
      ).toBe(404);
      expect(mockSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("admin preview", () => {
    it("renders the real email without claiming or sending, ignoring every switch", async () => {
      await setSwitch(false);
      envConfig.LEARNER_EMAIL_RECIPIENTS = "";
      const res = await call(previewHandler, {
        method: "GET",
        query: {
          kind: "COMPLETION_EMAIL",
          userId: PRIYA,
          courseId: COURSE_ID.toString(),
        },
      });
      expect(res._getStatusCode()).toBe(200);
      const { data } = res._getJSONData();
      expect(data).toMatchObject({
        to: "priya@example.com",
        subject: "🏆 You finished DSA <script>Basics</script>!",
      });
      expect(data.html).toContain(
        "https://www.example.com/shiksha/dsa-basics/learn",
      );
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await LearnerEmailDelivery.countDocuments()).toBe(0);
    });

    it("rejects unknown kinds, missing ids and unknown learners or courses", async () => {
      const preview = (query: Record<string, string>) =>
        call(previewHandler, { method: "GET", query });
      expect(
        (
          await preview({ kind: "NOPE", userId: PRIYA, courseId: "x" })
        )._getStatusCode(),
      ).toBe(400);
      expect(
        (
          await preview({ kind: "COMPLETION_EMAIL", userId: PRIYA })
        )._getStatusCode(),
      ).toBe(400);
      expect(
        (
          await preview({
            kind: "COMPLETION_EMAIL",
            userId: oid().toString(),
            courseId: COURSE_ID.toString(),
          })
        )._getStatusCode(),
      ).toBe(404);
      expect(
        (
          await preview({
            kind: "COMPLETION_EMAIL",
            userId: PRIYA,
            courseId: oid().toString(),
          })
        )._getStatusCode(),
      ).toBe(404);
    });
  });
});
