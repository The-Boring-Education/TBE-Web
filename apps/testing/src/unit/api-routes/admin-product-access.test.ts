import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetAdminAccessRecordsFromDB = vi.fn();
const mockGrantProductAccessInDB = vi.fn();
const mockRevokeProductAccessInDB = vi.fn();

vi.mock("@/lib/database", () => ({
  getAdminAccessRecordsFromDB: (...args: unknown[]) =>
    mockGetAdminAccessRecordsFromDB(...args),
  grantProductAccessInDB: (...args: unknown[]) =>
    mockGrantProductAccessInDB(...args),
  revokeProductAccessInDB: (...args: unknown[]) =>
    mockRevokeProductAccessInDB(...args),
}));

vi.mock("@/lib/utils/sentry", () => ({ captureAPIError: vi.fn() }));

vi.mock("@/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

import productAccessHandler from "@api/pages/api/v1/admin/product-access";
import revokeHandler from "@api/pages/api/v1/admin/product-access/revoke";

import { adminGuardMock } from "../../test-utils/api-handler-mock";

const ADMIN_EMAIL = "admin@example.com";
const LEARNER_ID = "507f1f77bcf86cd799439011";

type Handler = (req: NextApiRequest, res: NextApiResponse) => unknown;

const call = async (
  handler: Handler,
  method: "GET" | "POST" | "PUT",
  { query = {}, body }: { query?: Record<string, string>; body?: unknown } = {},
) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method,
    query,
    body: body as Record<string, unknown>,
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: JSON.parse(res._getData()) };
};

const validGrant = {
  email: "priya@example.com",
  productType: "ONCAMPUS",
  note: "Scholarship",
};

const validRevoke = {
  userId: LEARNER_ID,
  productType: "DSA_YATRA",
  note: "Chargeback",
};

describe("admin product access routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminGuardMock.mockImplementation(async (req: NextApiRequest) => {
      Object.assign(req, { adminUser: { id: "admin", email: ADMIN_EMAIL } });
      return true;
    });
    mockGetAdminAccessRecordsFromDB.mockResolvedValue({
      data: { rows: [], total: 0, page: 1, limit: 20 },
    });
  });

  describe("admin-only", () => {
    it.each([
      [401, "signed out"],
      [403, "not an admin"],
    ])("refuses callers who are %s (%s)", async (statusCode) => {
      adminGuardMock.mockImplementation(
        async (_req: NextApiRequest, res: NextApiResponse) => {
          res.status(statusCode).json({ status: false });
          return false;
        },
      );

      expect((await call(productAccessHandler, "GET")).status).toBe(statusCode);
      expect(
        (await call(productAccessHandler, "POST", { body: validGrant })).status,
      ).toBe(statusCode);
      expect(
        (await call(revokeHandler, "POST", { body: validRevoke })).status,
      ).toBe(statusCode);
      expect(mockGetAdminAccessRecordsFromDB).not.toHaveBeenCalled();
      expect(mockGrantProductAccessInDB).not.toHaveBeenCalled();
      expect(mockRevokeProductAccessInDB).not.toHaveBeenCalled();
    });
  });

  describe("GET /api/v1/admin/product-access", () => {
    it("lists current access holders of both products by default", async () => {
      const { status } = await call(productAccessHandler, "GET");

      expect(status).toBe(200);
      expect(mockGetAdminAccessRecordsFromDB).toHaveBeenCalledWith({
        productTypes: ["DSA_YATRA", "ONCAMPUS"],
        search: undefined,
        includeRevoked: false,
        page: 1,
        limit: 20,
      });
    });

    it("passes product, search, include revoked and paging through", async () => {
      await call(productAccessHandler, "GET", {
        query: {
          productType: "DSA_YATRA",
          q: " priya ",
          includeRevoked: "true",
          page: "2",
          limit: "10",
        },
      });

      expect(mockGetAdminAccessRecordsFromDB).toHaveBeenCalledWith({
        productTypes: ["DSA_YATRA"],
        search: "priya",
        includeRevoked: true,
        page: 2,
        limit: 10,
      });
    });

    it("rejects a product without one-time access", async () => {
      const { status } = await call(productAccessHandler, "GET", {
        query: { productType: "PREPYATRA" },
      });

      expect(status).toBe(400);
      expect(mockGetAdminAccessRecordsFromDB).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/v1/admin/product-access (grant)", () => {
    it("grants lifetime access as the acting admin", async () => {
      mockGrantProductAccessInDB.mockResolvedValue({
        data: { outcome: "GRANTED", learner: { id: LEARNER_ID } },
      });

      const { status, body } = await call(productAccessHandler, "POST", {
        body: { ...validGrant, note: "  Scholarship  " },
      });

      expect(status).toBe(201);
      expect(body.data.outcome).toBe("GRANTED");
      expect(mockGrantProductAccessInDB).toHaveBeenCalledWith({
        email: "priya@example.com",
        productType: "ONCAMPUS",
        grantedBy: ADMIN_EMAIL,
        note: "Scholarship",
      });
    });

    it("says when no user has the email", async () => {
      mockGrantProductAccessInDB.mockResolvedValue({
        data: { outcome: "USER_NOT_FOUND" },
      });

      const { status, body } = await call(productAccessHandler, "POST", {
        body: validGrant,
      });

      expect(status).toBe(404);
      expect(body.message).toBe("No user found with this email");
    });

    it("says when the learner already has access", async () => {
      mockGrantProductAccessInDB.mockResolvedValue({
        data: { outcome: "ALREADY_HAS_ACCESS" },
      });

      const { status, body } = await call(productAccessHandler, "POST", {
        body: validGrant,
      });

      expect(status).toBe(409);
      expect(body.message).toBe("This learner already has access");
    });

    it.each([
      [{ ...validGrant, email: "not-an-email" }, "A valid email is required"],
      [{ ...validGrant, productType: "PREPYATRA" }, "Invalid productType"],
      [{ ...validGrant, note: "   " }, "note"],
      [{ ...validGrant, note: "x".repeat(501) }, "note"],
      [{ email: validGrant.email, productType: "ONCAMPUS" }, "note"],
    ])("rejects %o", async (body, message) => {
      const response = await call(productAccessHandler, "POST", { body });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain(message);
      expect(mockGrantProductAccessInDB).not.toHaveBeenCalled();
    });

    it("reports a database failure", async () => {
      mockGrantProductAccessInDB.mockResolvedValue({
        error: "Failed to grant access",
      });

      const { status } = await call(productAccessHandler, "POST", {
        body: validGrant,
      });

      expect(status).toBe(500);
    });
  });

  describe("POST /api/v1/admin/product-access/revoke", () => {
    it("revokes every active record as the acting admin", async () => {
      mockRevokeProductAccessInDB.mockResolvedValue({ data: { revoked: 2 } });

      const { status, body } = await call(revokeHandler, "POST", {
        body: validRevoke,
      });

      expect(status).toBe(200);
      expect(body.data.revoked).toBe(2);
      expect(mockRevokeProductAccessInDB).toHaveBeenCalledWith({
        userId: LEARNER_ID,
        productType: "DSA_YATRA",
        revokedBy: ADMIN_EMAIL,
        note: "Chargeback",
      });
    });

    it("says when there is nothing to revoke", async () => {
      mockRevokeProductAccessInDB.mockResolvedValue({ data: { revoked: 0 } });

      const { status } = await call(revokeHandler, "POST", {
        body: validRevoke,
      });

      expect(status).toBe(404);
    });

    it.each([
      [{ ...validRevoke, userId: "nope" }, "A valid userId is required"],
      [{ ...validRevoke, productType: "COURSE" }, "Invalid productType"],
      [{ ...validRevoke, note: "" }, "note"],
    ])("rejects %o", async (body, message) => {
      const response = await call(revokeHandler, "POST", { body });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain(message);
      expect(mockRevokeProductAccessInDB).not.toHaveBeenCalled();
    });

    it("only accepts POST", async () => {
      expect((await call(revokeHandler, "GET")).status).toBe(405);
    });
  });
});
