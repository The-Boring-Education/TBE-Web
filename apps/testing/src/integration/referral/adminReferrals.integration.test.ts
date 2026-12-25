/**
 * Admin Referrals & SiteSettings (integration, in-memory MongoDB):
 * - Enforces withAdminAuth (401/403) and GET-only method/query validation
 * - Verifies totals, status filter, search (code/email/name), and pagination
 * - Verifies HIGH_UNCONVERTED_COUNT, RAPID_JOIN_BURST, and BURST_SAME_DOMAIN flags
 * - Verifies referralSystem defaults to false and persists admin toggles via SiteSettings API
 */
import type { NextApiRequest, NextApiResponse } from "next";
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

const { mockVerifyToken, mockIsAdminEmail } = vi.hoisted(() => ({
  mockVerifyToken: vi.fn(),
  mockIsAdminEmail: vi.fn(),
}));

vi.mock("@/middleware/api", () => ({
  connectDB: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/utils/cors", () => ({
  cors: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/auth/jwt", () => ({
  verifyToken: (...args: unknown[]) => mockVerifyToken(...args),
}));

vi.mock("@/lib/services/admin-cache", () => ({
  isAdminEmail: (...args: unknown[]) => mockIsAdminEmail(...args),
}));

import { Referral, SiteSetting, User } from "@api/lib/database/models";
import adminReferralsHandler from "@api/pages/api/v1/admin/referrals";
import adminSiteSettingsHandler from "@api/pages/api/v1/admin/site-settings";

import {
  clearCollections,
  ist,
  minutesLater,
  startMongo,
} from "../leaderboard/mongo";

const MONDAY_NOON = ist("2026-09-21T12:00:00");

const asAdmin = () => {
  mockVerifyToken.mockReturnValue({
    sub: "admin-user-1",
    email: "admin@theboringeducation.com",
    name: "TBE Admin",
    type: "access",
  });
  mockIsAdminEmail.mockResolvedValue(true);
};

const asLearner = () => {
  mockVerifyToken.mockReturnValue({
    sub: "learner-user-1",
    email: "learner@example.com",
    name: "Regular Learner",
    type: "access",
  });
  mockIsAdminEmail.mockResolvedValue(false);
};

const callRoute = async (
  handler: (req: NextApiRequest, res: NextApiResponse) => unknown,
  {
    method = "GET",
    query = {},
    body,
    token = "valid-admin-token",
  }: {
    method?: "GET" | "PATCH" | "POST";
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    token?: string | null;
  } = {},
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
    body: JSON.parse(res._getData() as string),
  };
};

const createUser = (fields: Record<string, unknown>) =>
  User.create({ provider: "google", ...fields });

describe("admin referrals and siteSettings (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("admin_referrals");
    await Promise.all([
      User.syncIndexes(),
      Referral.syncIndexes(),
      SiteSetting.syncIndexes(),
    ]);
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => {
    vi.clearAllMocks();
    await clearCollections();
  });

  it("enforces withAdminAuth: returns 401 when unauthenticated and 403 for non-admin learners", async () => {
    const unauth = await callRoute(adminReferralsHandler, { token: null });
    expect(unauth.status).toBe(401);

    asLearner();
    const nonAdmin = await callRoute(adminReferralsHandler, {
      token: "learner-jwt",
    });
    expect(nonAdmin.status).toBe(403);

    asAdmin();
    const wrongMethod = await callRoute(adminReferralsHandler, {
      method: "POST",
    });
    expect(wrongMethod.status).toBe(405);

    const badStatus = await callRoute(adminReferralsHandler, {
      query: { status: "INVALID" },
    });
    expect(badStatus.status).toBe(400);
  });

  it("returns accurate totals, status filter, search by code/email, and server pagination", async () => {
    asAdmin();
    await SiteSetting.create({
      key: "referralSystem",
      value: true,
      updatedBy: { id: "admin-1", email: "admin@tbe.dev" },
    });

    const referrerA = await createUser({
      name: "Riya Sharma",
      email: "riya@example.com",
      referralCode: "TBE-AAAA",
    });
    const referrerB = await createUser({
      name: "Dev Patel",
      email: "dev@example.com",
      referralCode: "TBE-BBBB",
    });

    const ref1 = await createUser({
      name: "Aarav One",
      email: "aarav1@gmail.com",
    });
    const ref2 = await createUser({
      name: "Priya Two",
      email: "priya2@gmail.com",
    });
    const ref3 = await createUser({
      name: "Kabir Three",
      email: "kabir3@gmail.com",
    });

    await Referral.create([
      {
        referrerId: referrerA._id,
        refereeId: ref1._id,
        referralCode: "TBE-AAAA",
        status: "SUCCESSFUL",
        app: "platform",
        joinedAt: MONDAY_NOON,
        successfulAt: minutesLater(MONDAY_NOON, 15),
        rewardPoints: 20,
        rewardedAt: minutesLater(MONDAY_NOON, 15),
      },
      {
        referrerId: referrerA._id,
        refereeId: ref2._id,
        referralCode: "TBE-AAAA",
        status: "JOINED",
        app: "platform",
        joinedAt: minutesLater(MONDAY_NOON, 10),
        rewardPoints: 0,
      },
      {
        referrerId: referrerB._id,
        refereeId: ref3._id,
        referralCode: "TBE-BBBB",
        status: "JOINED",
        app: "platform",
        joinedAt: minutesLater(MONDAY_NOON, 20),
        rewardPoints: 0,
      },
    ]);

    const full = await callRoute(adminReferralsHandler, {
      query: { page: "1", limit: "2" },
    });
    expect(full.status).toBe(200);
    expect(full.body.data.enabled).toBe(true);
    expect(full.body.data.totals).toEqual({
      totalJoined: 3,
      totalSuccessful: 1,
      conversionRate: 33.3,
      totalPointsAwarded: 20,
    });
    expect(full.body.data.referrals).toHaveLength(2);
    expect(full.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    // Newest joinedAt first -> Kabir Three (TBE-BBBB)
    expect(full.body.data.referrals[0].referee.email).toBe("kabir3@gmail.com");

    const page2 = await callRoute(adminReferralsHandler, {
      query: { page: "2", limit: "2" },
    });
    expect(page2.body.data.referrals).toHaveLength(1);
    expect(page2.body.data.referrals[0].referee.email).toBe("aarav1@gmail.com");

    const onlySuccessful = await callRoute(adminReferralsHandler, {
      query: { status: "SUCCESSFUL" },
    });
    expect(onlySuccessful.body.data.referrals).toHaveLength(1);
    expect(onlySuccessful.body.data.referrals[0].status).toBe("SUCCESSFUL");

    const searchByCode = await callRoute(adminReferralsHandler, {
      query: { search: "TBE-BBBB" },
    });
    expect(searchByCode.body.data.referrals).toHaveLength(1);
    expect(searchByCode.body.data.referrals[0].referrer.email).toBe(
      "dev@example.com",
    );

    const searchByRefereeEmail = await callRoute(adminReferralsHandler, {
      query: { search: "priya2@gmail.com" },
    });
    expect(searchByRefereeEmail.body.data.referrals).toHaveLength(1);
    expect(searchByRefereeEmail.body.data.referrals[0].referee.name).toBe(
      "Priya Two",
    );
  });

  it("surfaces HIGH_UNCONVERTED_COUNT, RAPID_JOIN_BURST, and BURST_SAME_DOMAIN anomaly flags", async () => {
    asAdmin();
    const spammer = await createUser({
      name: "Spam Referrer",
      email: "spammer@example.com",
      referralCode: "TBE-SPAM",
    });

    const referees = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        createUser({
          name: `Bot ${idx}`,
          email: `bot${idx}@disposable-mail.org`,
        }),
      ),
    );

    await Referral.create(
      referees.map((referee, idx) => ({
        referrerId: spammer._id,
        refereeId: referee._id,
        referralCode: "TBE-SPAM",
        status: "JOINED",
        app: "platform",
        joinedAt: minutesLater(MONDAY_NOON, idx * 5),
        rewardPoints: 0,
      })),
    );

    const res = await callRoute(adminReferralsHandler);
    expect(res.status).toBe(200);

    const reasons = res.body.data.flags.map(
      (f: { reason: string }) => f.reason,
    );
    expect(reasons).toContain("HIGH_UNCONVERTED_COUNT");
    expect(reasons).toContain("RAPID_JOIN_BURST");
    expect(reasons).toContain("BURST_SAME_DOMAIN");
  });

  it("includes referralSystem defaulting to false in SiteSettings and persists admin toggles", async () => {
    asAdmin();

    const initial = await callRoute(adminSiteSettingsHandler);
    expect(initial.status).toBe(200);
    const initialReferralSetting = initial.body.data.find(
      (r: { key: string }) => r.key === "referralSystem",
    );
    expect(initialReferralSetting).toMatchObject({
      key: "referralSystem",
      value: false,
      isDefault: true,
    });

    const toggledOn = await callRoute(adminSiteSettingsHandler, {
      method: "PATCH",
      body: { key: "referralSystem", value: true },
    });
    expect(toggledOn.status).toBe(200);
    expect(toggledOn.body.data).toMatchObject({
      key: "referralSystem",
      value: true,
      isDefault: false,
    });

    const overviewAfterOn = await callRoute(adminReferralsHandler);
    expect(overviewAfterOn.body.data.enabled).toBe(true);

    const toggledOff = await callRoute(adminSiteSettingsHandler, {
      method: "PATCH",
      body: { key: "referralSystem", value: false },
    });
    expect(toggledOff.status).toBe(200);
    expect(toggledOff.body.data.value).toBe(false);

    const overviewAfterOff = await callRoute(adminReferralsHandler);
    expect(overviewAfterOff.body.data.enabled).toBe(false);
  });
});
