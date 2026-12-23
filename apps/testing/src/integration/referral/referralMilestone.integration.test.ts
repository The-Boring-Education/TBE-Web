/**
 * Referral Milestone (integration): first qualifying Learning Action promotion
 * from JOINED -> SUCCESSFUL, REFER Lifetime Points awarding without touching
 * PeriodScore, concurrency & reversal safety, and GET /api/v1/referrals/me
 * masked summaries against in-memory MongoDB.
 */
import {
  Gamification,
  PeriodScore,
  PointEvent,
  Referral,
  SiteSetting,
  User,
} from "@api/lib/database/models";
import { recordPointEvent } from "@api/lib/database/queries/pointLedger";
import { createJoinedReferralInDB } from "@api/lib/database/queries/referral";
import meHandler from "@api/pages/api/v1/referrals/me";
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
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
  clearCollections,
  ist,
  minutesLater,
  startMongo,
} from "../leaderboard/mongo";

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (fn: NextApiHandler) => fn,
}));

vi.mock("@api/middleware/admin", () => ({
  withUserAuth:
    (fn: NextApiHandler) => (req: NextApiRequest, res: NextApiResponse) => {
      const raw = req.headers["x-test-user"];
      if (typeof raw !== "string") {
        res.status(401).json({ status: false, message: "Unauthorized" });
        return;
      }
      (req as NextApiRequest & { user?: unknown }).user = JSON.parse(raw);
      return fn(req, res);
    },
}));

const MONDAY_NOON = ist("2026-09-21T12:00:00");

const setReferralSystem = (value: boolean) =>
  SiteSetting.findOneAndUpdate(
    { key: "referralSystem" },
    { $set: { value, updatedBy: { id: "admin", email: "admin@tbe.dev" } } },
    { upsert: true },
  );

const createUser = (fields: Record<string, unknown>) =>
  User.create({ provider: "google", ...fields });

const createJoinedPair = async (options?: {
  refereeName?: string;
  refereeEmail?: string;
  refereeImage?: string;
  joinedAt?: Date;
}) => {
  const referrer = await createUser({
    name: "Riya Sharma",
    email: `riya-${Date.now()}-${Math.random()}@example.com`,
    referralCode: `TBE-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()
      .replace(/[01OI]/g, "7")}`,
    isOnboarded: true,
  });
  const referee = await createUser({
    name: options?.refereeName ?? "Aarav Kumar",
    email: options?.refereeEmail ?? "aarav.secret@example.com",
    image: options?.refereeImage ?? "https://cdn.example.com/aarav.png",
    contactNo: "+919999888877",
    isOnboarded: true,
  });

  await createJoinedReferralInDB({
    referrerId: String(referrer._id),
    refereeId: String(referee._id),
    referralCode: referrer.referralCode!,
    now: options?.joinedAt ?? MONDAY_NOON,
  });

  return { referrer, referee };
};

const callMe = async (user: { _id: unknown; email: string; name?: string }) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "GET",
    headers: {
      "x-test-user": JSON.stringify({
        sub: String(user._id),
        email: user.email,
        name: user.name ?? "Referrer",
        type: "access",
      }),
    },
  });
  await meHandler(req, res);
  const raw = res._getData() as string;
  return {
    status: res._getStatusCode(),
    raw,
    body: JSON.parse(raw),
  };
};

describe("referral milestone (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("referral_milestone");
    await Promise.all([User.syncIndexes(), Referral.syncIndexes()]);
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => {
    await clearCollections();
    await setReferralSystem(true);
  });

  it("first qualifying Learning Action promotes JOINED -> SUCCESSFUL and credits 20 REFER Lifetime Points without PeriodScore", async () => {
    const { referrer, referee } = await createJoinedPair();
    const actionAt = minutesLater(MONDAY_NOON, 5);

    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
      app: "PLATFORM",
      now: actionAt,
    });

    const referral = await Referral.findOne({ refereeId: referee._id }).lean();
    expect(referral).toMatchObject({
      status: "SUCCESSFUL",
      rewardPoints: 20,
    });
    expect(referral?.successfulAt).toEqual(actionAt);
    expect(referral?.rewardedAt).toEqual(actionAt);

    const referrerGamification = await Gamification.findOne({
      userId: referrer._id,
    }).lean();
    expect(referrerGamification?.points).toBe(20);

    const referEvents = await PointEvent.find({
      userId: referrer._id,
      actionType: "REFER",
    }).lean();
    expect(referEvents).toHaveLength(1);
    expect(referEvents[0]).toMatchObject({
      points: 20,
      itemId: String(referee._id),
      countedForLeaderboard: false,
    });

    // Referrer's PeriodScore counters stay untouched.
    expect(await PeriodScore.countDocuments({ userId: referrer._id })).toBe(0);
  });

  it("second Learning Action by the same referee is a no-op and awards 0 extra referral points", async () => {
    const { referrer, referee } = await createJoinedPair();

    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
      now: MONDAY_NOON,
    });
    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_QUESTION",
      itemId: "question-1",
      now: minutesLater(MONDAY_NOON, 10),
    });

    const referrerGamification = await Gamification.findOne({
      userId: referrer._id,
    }).lean();
    expect(referrerGamification?.points).toBe(20);
    expect(
      await PointEvent.countDocuments({
        userId: referrer._id,
        actionType: "REFER",
      }),
    ).toBe(1);
  });

  it("ENGAGEMENT actions and missing-item actions do not promote JOINED -> SUCCESSFUL", async () => {
    const { referrer, referee } = await createJoinedPair();

    await recordPointEvent({
      userId: String(referee._id),
      actionType: "ENROLL_COURSE",
      itemId: "course-1",
      now: MONDAY_NOON,
    });
    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_QUESTION",
      now: minutesLater(MONDAY_NOON, 2),
    });

    const referral = await Referral.findOne({ refereeId: referee._id }).lean();
    expect(referral).toMatchObject({
      status: "JOINED",
      rewardPoints: 0,
    });
    expect(referral?.successfulAt).toBeUndefined();
    expect(
      await Gamification.findOne({ userId: referrer._id }).lean(),
    ).toBeNull();
  });

  it("un-completing (isReversal) never reverts SUCCESSFUL status or claws back REFER points", async () => {
    const { referrer, referee } = await createJoinedPair();

    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
      now: MONDAY_NOON,
    });
    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
      isReversal: true,
      now: minutesLater(MONDAY_NOON, 3),
    });

    const referral = await Referral.findOne({ refereeId: referee._id }).lean();
    expect(referral).toMatchObject({
      status: "SUCCESSFUL",
      rewardPoints: 20,
    });
    const referrerGamification = await Gamification.findOne({
      userId: referrer._id,
    }).lean();
    expect(referrerGamification?.points).toBe(20);
  });

  it("concurrent Learning Actions for the same referee credit REFER at most once", async () => {
    const { referrer, referee } = await createJoinedPair();

    await Promise.all([
      recordPointEvent({
        userId: String(referee._id),
        actionType: "COMPLETE_COURSE_CHAPTER",
        itemId: "chapter-concurrent-1",
        now: MONDAY_NOON,
      }),
      recordPointEvent({
        userId: String(referee._id),
        actionType: "COMPLETE_QUESTION",
        itemId: "question-concurrent-1",
        now: MONDAY_NOON,
      }),
    ]);

    const referral = await Referral.findOne({ refereeId: referee._id }).lean();
    expect(referral?.status).toBe("SUCCESSFUL");
    expect(
      await PointEvent.countDocuments({
        userId: referrer._id,
        actionType: "REFER",
      }),
    ).toBe(1);
    const referrerGamification = await Gamification.findOne({
      userId: referrer._id,
    }).lean();
    expect(referrerGamification?.points).toBe(20);
  });

  it("GET /api/v1/referrals/me returns accurate summary and masked names with zero referee PII", async () => {
    const referrer = await createUser({
      name: "Riya Sharma",
      email: "riya@example.com",
      referralCode: "TBE-7K2M",
      isOnboarded: true,
    });
    const refereeOne = await createUser({
      name: "Aarav Kumar",
      email: "aarav.private@example.com",
      contactNo: "+919111222333",
      image: "https://cdn.example.com/aarav.png",
      isOnboarded: true,
    });
    const refereeTwo = await createUser({
      name: "Priya",
      email: "priya.private@example.com",
      contactNo: "+919444555666",
      isOnboarded: true,
    });

    await createJoinedReferralInDB({
      referrerId: String(referrer._id),
      refereeId: String(refereeOne._id),
      referralCode: "TBE-7K2M",
      now: MONDAY_NOON,
    });
    await createJoinedReferralInDB({
      referrerId: String(referrer._id),
      refereeId: String(refereeTwo._id),
      referralCode: "TBE-7K2M",
      now: minutesLater(MONDAY_NOON, 5),
    });

    await recordPointEvent({
      userId: String(refereeOne._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-me-1",
      now: minutesLater(MONDAY_NOON, 10),
    });

    const { status, raw, body } = await callMe(referrer);

    expect(status).toBe(200);
    expect(body.data.summary).toEqual({
      totalJoined: 2,
      totalSuccessful: 1,
      pointsEarned: 20,
    });
    expect(body.data.referrals).toHaveLength(2);
    // Sorted newest joinedAt first.
    expect(body.data.referrals[0]).toMatchObject({
      refereeName: "Priya",
      status: "JOINED",
    });
    expect(body.data.referrals[1]).toMatchObject({
      refereeName: "Aarav K.",
      refereeImage: "https://cdn.example.com/aarav.png",
      status: "SUCCESSFUL",
    });
    expect(body.data.referrals[1].successfulAt).toBeDefined();

    // Never expose email, phone, or referee userId in payload.
    expect(raw).not.toMatch(/aarav\.private@example\.com/i);
    expect(raw).not.toMatch(/priya\.private@example\.com/i);
    expect(raw).not.toContain("+919111222333");
    expect(raw).not.toContain("+919444555666");
    expect(raw).not.toContain(String(refereeOne._id));
    expect(raw).not.toContain(String(refereeTwo._id));
  });

  it("skips referral promotion when SiteSetting.referralSystem is false", async () => {
    const { referrer, referee } = await createJoinedPair();
    await setReferralSystem(false);

    await recordPointEvent({
      userId: String(referee._id),
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-off-1",
      now: MONDAY_NOON,
    });

    const referral = await Referral.findOne({ refereeId: referee._id }).lean();
    expect(referral).toMatchObject({
      status: "JOINED",
      rewardPoints: 0,
    });
    expect(
      await Gamification.findOne({ userId: referrer._id }).lean(),
    ).toBeNull();
  });
});
