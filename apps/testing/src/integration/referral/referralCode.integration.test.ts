/**
 * Referral Code (integration): code assignment and /api/v1/referrals routes
 * against an in-memory MongoDB.
 */
import { SiteSetting, User } from "@api/lib/database/models";
import { ensureUserReferralCode } from "@api/lib/database/queries/referral";
import meHandler from "@api/pages/api/v1/referrals/me";
import validateHandler from "@api/pages/api/v1/referrals/validate";
import { REFERRAL_CODE_REGEX } from "@tbe/constants";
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

// Stands in for the JWT check: the test names the caller in `x-test-user`.
vi.mock("@api/middleware/admin", () => ({
  withUserAuth:
    (fn: NextApiHandler) => (req: NextApiRequest, res: NextApiResponse) => {
      const raw = req.headers["x-test-user"];
      if (typeof raw !== "string") {
        res.status(401).json({ status: false });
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

const call = async (
  handler: NextApiHandler,
  user: { _id: unknown; email: string },
  query: Record<string, string> = {},
  method: "GET" | "POST" = "GET",
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query,
    headers: {
      "x-test-user": JSON.stringify({
        sub: String(user._id),
        email: user.email,
        name: "Caller",
        type: "access",
      }),
    },
  });
  await handler(req, res);
  return {
    status: res._getStatusCode(),
    raw: res._getData() as string,
    body: JSON.parse(res._getData() as string),
  };
};

describe("referral code (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    stop = await startMongo("referral_code");
    await User.syncIndexes();
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => clearCollections());

  describe("ensureUserReferralCode", () => {
    it("assigns one code and returns it on every later call", async () => {
      const user = await createUser({
        name: "Aarav Kumar",
        userName: "aarav",
        email: "aarav@example.com",
      });

      const first = await ensureUserReferralCode(String(user._id));
      const second = await ensureUserReferralCode(String(user._id));

      expect(first.data).toMatch(REFERRAL_CODE_REGEX);
      expect(first.data).not.toContain("AARAV");
      expect(second.data).toBe(first.data);
      const stored = await User.findById(user._id).lean();
      expect(stored?.referralCode).toBe(first.data);
    });

    it("hands concurrent calls the same code", async () => {
      const user = await createUser({ name: "Riya", email: "riya@x.com" });

      const results = await Promise.all(
        Array.from({ length: 8 }, () =>
          ensureUserReferralCode(String(user._id)),
        ),
      );

      const codes = new Set(results.map((r) => r.data));
      expect(results.every((r) => r.error === undefined)).toBe(true);
      expect(codes.size).toBe(1);
    });

    it("lets many learners without a code coexist, and gives each a different one", async () => {
      const users = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createUser({ name: `L${i}`, email: `l${i}@x.com` }),
        ),
      );

      const codes = await Promise.all(
        users.map((u) => ensureUserReferralCode(String(u._id))),
      );

      expect(new Set(codes.map((c) => c.data)).size).toBe(5);
    });
  });

  describe("GET /api/v1/referrals/validate", () => {
    const referrerFields = {
      name: "Aarav Kumar",
      email: "Aarav@Example.com",
      referralCode: "TBE-7K2M",
      isOnboarded: true,
    };

    beforeEach(async () => setReferralSystem(true));

    it("accepts a valid code with only the referrer's first name", async () => {
      await createUser(referrerFields);
      const caller = await createUser({ name: "New", email: "new@x.com" });

      const { status, body, raw } = await call(validateHandler, caller, {
        code: " tbe-7k2m ",
      });

      expect(status).toBe(200);
      expect(body.data).toEqual({ valid: true, referrerFirstName: "Aarav" });
      expect(raw).not.toMatch(/example\.com/i);
    });

    it("rejects the caller's own code", async () => {
      const self = await createUser(referrerFields);

      const { body } = await call(validateHandler, self, { code: "TBE-7K2M" });

      expect(body.data).toEqual({ valid: false, reason: "SELF_REFERRAL" });
    });

    it("rejects a code owned by another account with the same email in a different case", async () => {
      await createUser(referrerFields);
      // A second account whose token carries the referrer's email.
      const caller = await createUser({ name: "Alt", email: "alt@x.com" });

      const { body } = await call(
        validateHandler,
        { _id: caller._id, email: "  aarav@EXAMPLE.com" },
        { code: "TBE-7K2M" },
      );

      expect(body.data).toEqual({ valid: false, reason: "SELF_REFERRAL" });
    });

    it.each([["TBE-0K2M"], ["nope"], [""]])(
      "rejects malformed code %j",
      async (code) => {
        const caller = await createUser({ name: "New", email: "new@x.com" });

        const { body } = await call(validateHandler, caller, { code });

        expect(body.data).toEqual({ valid: false, reason: "INVALID_FORMAT" });
      },
    );

    it("rejects an unknown code", async () => {
      const caller = await createUser({ name: "New", email: "new@x.com" });

      const { body } = await call(validateHandler, caller, {
        code: "TBE-ZZZZ",
      });

      expect(body.data).toEqual({ valid: false, reason: "NOT_FOUND" });
    });

    it("rejects a caller who already finished onboarding", async () => {
      await createUser(referrerFields);
      const caller = await createUser({
        name: "Old",
        email: "old@x.com",
        isOnboarded: true,
      });

      const { body } = await call(validateHandler, caller, {
        code: "TBE-7K2M",
      });

      expect(body.data).toEqual({ valid: false, reason: "ALREADY_ONBOARDED" });
    });

    it("only allows GET", async () => {
      const caller = await createUser({ name: "New", email: "new@x.com" });

      const { status } = await call(validateHandler, caller, {}, "POST");

      expect(status).toBe(405);
    });
  });

  describe("GET /api/v1/referrals/me", () => {
    it("returns the learner's code and invite link, the same on every call", async () => {
      await setReferralSystem(true);
      const user = await createUser({ name: "Riya", email: "riya@x.com" });

      const first = await call(meHandler, user);
      const second = await call(meHandler, user);

      expect(first.status).toBe(200);
      expect(first.body.data).toMatchObject({
        enabled: true,
        summary: { totalJoined: 0, totalSuccessful: 0, pointsEarned: 0 },
        referrals: [],
      });
      expect(first.body.data.referralCode).toMatch(REFERRAL_CODE_REGEX);
      expect(first.body.data.shareUrl).toContain(
        `?ref=${first.body.data.referralCode}`,
      );
      expect(second.body.data.referralCode).toBe(first.body.data.referralCode);
    });
  });

  describe("when the referralSystem Site Setting is off", () => {
    it("is off by default: validate says DISABLED and /me creates no code", async () => {
      await createUser({
        name: "Aarav",
        email: "a@x.com",
        referralCode: "TBE-7K2M",
      });
      const caller = await createUser({ name: "New", email: "new@x.com" });

      const validate = await call(validateHandler, caller, {
        code: "TBE-7K2M",
      });
      const me = await call(meHandler, caller);

      expect(validate.body.data).toEqual({ valid: false, reason: "DISABLED" });
      expect(me.body.data).toMatchObject({
        enabled: false,
        referralCode: null,
        shareUrl: null,
      });
      const stored = await User.findById(caller._id).lean();
      expect(stored?.referralCode).toBeUndefined();
    });

    it("still shows a code the learner already has", async () => {
      await setReferralSystem(false);
      const user = await createUser({
        name: "Aarav",
        email: "a@x.com",
        referralCode: "TBE-7K2M",
      });

      const { body } = await call(meHandler, user);

      expect(body.data).toMatchObject({
        enabled: false,
        referralCode: "TBE-7K2M",
      });
    });
  });
});
