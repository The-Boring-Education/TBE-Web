/**
 * Onboarding Referral Attribution (integration): Referral ledger creation,
 * self-referral rejection, permanent lock after onboarding, and SiteSetting guard
 * against in-memory MongoDB.
 */
import {
  PointEvent,
  Referral,
  SiteSetting,
  User,
} from "@api/lib/database/models";
import { createJoinedReferralInDB } from "@api/lib/database/queries/referral";
import onboardingHandler from "@api/pages/api/v1/user/onboarding";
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

import { clearCollections, startMongo } from "../leaderboard/mongo";

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (fn: NextApiHandler) => fn,
}));

vi.mock("@api/lib/services", () => ({
  emailTriggerService: {
    sendExternalEmail: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("@api/middleware/admin", () => ({
  withUserAuth:
    (fn: NextApiHandler, options?: { allowUnauthenticated?: boolean }) =>
    (req: NextApiRequest, res: NextApiResponse) => {
      const raw = req.headers["x-test-user"];
      if (typeof raw !== "string") {
        if (options?.allowUnauthenticated) return fn(req, res);
        res.status(401).json({ status: false, message: "Unauthorized" });
        return;
      }
      (req as NextApiRequest & { user?: unknown }).user = JSON.parse(raw);
      return fn(req, res);
    },
}));

const setReferralSystem = (value: boolean) =>
  SiteSetting.findOneAndUpdate(
    { key: "referralSystem" },
    { $set: { value, updatedBy: { id: "admin", email: "admin@tbe.dev" } } },
    { upsert: true },
  );

const createUser = (fields: Record<string, unknown>) =>
  User.create({ provider: "google", ...fields });

type Learner = { _id: unknown; email: string; name?: string };

const postOnboarding = async (
  user: Learner,
  body: Record<string, unknown>,
  // Who the access token belongs to; null sends no token at all.
  caller: Learner | null = user,
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
    query: { userId: String(user._id) },
    headers: caller
      ? {
          "x-test-user": JSON.stringify({
            sub: String(caller._id),
            email: caller.email,
            name: caller.name ?? "Learner",
            type: "access",
          }),
        }
      : {},
    body: {
      userId: String(user._id),
      userName: `user_${String(user._id).slice(-6)}`,
      occupation: "TECH_STUDENT",
      purpose: ["web_dev"],
      contactNo: "+919876543210",
      ...body,
    },
  });
  await onboardingHandler(req, res);
  return {
    status: res._getStatusCode(),
    body: JSON.parse(res._getData() as string),
  };
};

describe("onboarding referral attribution (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("referral_onboarding");
    await Promise.all([User.syncIndexes(), Referral.syncIndexes()]);
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => clearCollections());

  it("valid referralCode on first onboarding creates JOINED referral with 0 points", async () => {
    await setReferralSystem(true);
    const referrer = await createUser({
      name: "Aarav Kumar",
      email: "aarav@example.com",
      referralCode: "TBE-7K2M",
      isOnboarded: true,
    });
    const newbie = await createUser({
      name: "Riya",
      email: "riya@example.com",
      isOnboarded: false,
    });

    const res = await postOnboarding(newbie, { referralCode: " tbe-7k2m " });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);

    const updatedNewbie = await User.findById(newbie._id).lean();
    expect(updatedNewbie?.isOnboarded).toBe(true);
    expect(updatedNewbie?.referralCode).toMatch(/^TBE-/);

    const referral = await Referral.findOne({ refereeId: newbie._id }).lean();
    expect(referral).toMatchObject({
      referrerId: referrer._id,
      refereeId: newbie._id,
      referralCode: "TBE-7K2M",
      status: "JOINED",
      app: "platform",
      rewardPoints: 0,
    });
    expect(await PointEvent.countDocuments({ userId: referrer._id })).toBe(0);
  });

  it("locks referral attribution permanently once onboarding completes", async () => {
    await setReferralSystem(true);
    const referrerA = await createUser({
      name: "Aarav",
      email: "a@x.com",
      referralCode: "TBE-7K2M",
      isOnboarded: true,
    });
    await createUser({
      name: "Vikram",
      email: "v@x.com",
      referralCode: "TBE-8M3N",
      isOnboarded: true,
    });
    const newbie = await createUser({
      name: "Riya",
      email: "riya@x.com",
      isOnboarded: false,
    });

    const first = await postOnboarding(newbie, { referralCode: "TBE-7K2M" });
    expect(first.status).toBe(200);

    const second = await postOnboarding(newbie, { referralCode: "TBE-8M3N" });
    expect(second.status).toBe(400);
    expect(second.body.error).toBe("ALREADY_ONBOARDED");

    const referrals = await Referral.find({ refereeId: newbie._id }).lean();
    expect(referrals).toHaveLength(1);
    expect(referrals[0]?.referrerId).toEqual(referrerA._id);
  });

  it("blocks self-referral by user id or case-different normalized email", async () => {
    await setReferralSystem(true);
    const userWithCode = await createUser({
      name: "Riya",
      email: "Riya@Example.COM",
      referralCode: "TBE-7K2M",
      isOnboarded: false,
    });

    const sameIdAttempt = await postOnboarding(userWithCode, {
      referralCode: "TBE-7K2M",
    });
    expect(sameIdAttempt.status).toBe(400);
    expect(sameIdAttempt.body.error).toBe("SELF_REFERRAL");

    const sameEmailOtherAccount = await createUser({
      name: "Riya Alt",
      email: " riya@example.com ",
      isOnboarded: false,
    });
    const sameEmailAttempt = await postOnboarding(sameEmailOtherAccount, {
      referralCode: "TBE-7K2M",
    });
    expect(sameEmailAttempt.status).toBe(400);
    expect(sameEmailAttempt.body.error).toBe("SELF_REFERRAL");

    expect(await Referral.countDocuments()).toBe(0);
    expect((await User.findById(userWithCode._id).lean())?.isOnboarded).toBe(
      false,
    );
  });

  it("enforces unique refereeId across concurrent createJoinedReferralInDB writes", async () => {
    const referrerA = await createUser({
      name: "A",
      email: "a@x.com",
      referralCode: "TBE-2A2A",
    });
    const referrerB = await createUser({
      name: "B",
      email: "b@x.com",
      referralCode: "TBE-3B3B",
    });
    const referee = await createUser({
      name: "C",
      email: "c@x.com",
    });

    const [r1, r2] = await Promise.all([
      createJoinedReferralInDB({
        referrerId: String(referrerA._id),
        refereeId: String(referee._id),
        referralCode: "TBE-2A2A",
      }),
      createJoinedReferralInDB({
        referrerId: String(referrerB._id),
        refereeId: String(referee._id),
        referralCode: "TBE-3B3B",
      }),
    ]);

    expect(r1.error).toBeUndefined();
    expect(r2.error).toBeUndefined();
    expect(await Referral.countDocuments({ refereeId: referee._id })).toBe(1);
  });

  it("allows onboarding normally without creating Referral when referralSystem SiteSetting is false", async () => {
    await setReferralSystem(false);
    await createUser({
      name: "Aarav",
      email: "a@x.com",
      referralCode: "TBE-7K2M",
      isOnboarded: true,
    });
    const newbie = await createUser({
      name: "Riya",
      email: "riya@x.com",
      isOnboarded: false,
    });

    const res = await postOnboarding(newbie, { referralCode: "TBE-7K2M" });
    expect(res.status).toBe(200);
    expect((await User.findById(newbie._id).lean())?.isOnboarded).toBe(true);
    expect(await Referral.countDocuments()).toBe(0);
  });

  it("rejects unknown referralCode when referralSystem is true without completing onboarding", async () => {
    await setReferralSystem(true);
    const newbie = await createUser({
      name: "Riya",
      email: "riya@x.com",
      isOnboarded: false,
    });

    const res = await postOnboarding(newbie, { referralCode: "TBE-ZZZZ" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("NOT_FOUND");
    expect((await User.findById(newbie._id).lean())?.isOnboarded).toBe(false);
  });

  describe("without a signed-in learner", () => {
    const seed = async () => {
      await setReferralSystem(true);
      const referrer = await createUser({
        name: "Aarav Kumar",
        email: "aarav@example.com",
        referralCode: "TBE-7K2M",
        isOnboarded: true,
      });
      const newbie = await createUser({
        name: "Riya",
        email: "riya@example.com",
        isOnboarded: false,
      });
      return { referrer, newbie };
    };

    it("refuses a referralCode sent with no token and leaves the learner untouched", async () => {
      const { newbie } = await seed();

      const res = await postOnboarding(
        newbie,
        { referralCode: "TBE-7K2M" },
        null,
      );

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("AUTH_REQUIRED");
      expect((await User.findById(newbie._id).lean())?.isOnboarded).toBe(false);
      expect(await Referral.countDocuments({ refereeId: newbie._id })).toBe(0);
    });

    it("still onboards a learner with no token when no referralCode is sent", async () => {
      const { newbie } = await seed();

      const res = await postOnboarding(newbie, {}, null);

      expect(res.status).toBe(200);
      expect((await User.findById(newbie._id).lean())?.isOnboarded).toBe(true);
      expect(await Referral.countDocuments({ refereeId: newbie._id })).toBe(0);
    });

    it("refuses a referralCode for another learner's account", async () => {
      const { referrer, newbie } = await seed();

      const res = await postOnboarding(
        newbie,
        { userId: String(newbie._id), referralCode: "TBE-7K2M" },
        referrer,
      );

      expect([401, 403]).toContain(res.status);
      expect((await User.findById(newbie._id).lean())?.isOnboarded).toBe(false);
      expect(await Referral.countDocuments({ refereeId: newbie._id })).toBe(0);
    });
  });
});
