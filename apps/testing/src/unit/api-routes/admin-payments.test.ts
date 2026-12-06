import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetAdminPaymentsFromDB = vi.fn();

vi.mock("@/lib/database", () => ({
  getAdminPaymentsFromDB: (...args: unknown[]) =>
    mockGetAdminPaymentsFromDB(...args),
}));

vi.mock("@/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

import handler from "@api/pages/api/v1/admin/payments";

import { adminGuardMock } from "../../test-utils/api-handler-mock";

const get = async (query: Record<string, string> = {}) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "GET",
    query,
  });
  await handler(req, res);
  return res;
};

describe("GET /api/v1/admin/payments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminGuardMock.mockResolvedValue(true);
    mockGetAdminPaymentsFromDB.mockResolvedValue({
      data: { rows: [], total: 0, page: 1, limit: 20 },
    });
  });

  it("is admin-only", async () => {
    adminGuardMock.mockImplementation(
      async (_req: NextApiRequest, res: NextApiResponse) => {
        res.status(403).json({ status: false });
        return false;
      },
    );

    const res = await get();

    expect(res._getStatusCode()).toBe(403);
    expect(mockGetAdminPaymentsFromDB).not.toHaveBeenCalled();
  });

  it("lists DSA Yatra and On-Campus orders by default, first page of 20", async () => {
    const res = await get();

    expect(res._getStatusCode()).toBe(200);
    expect(mockGetAdminPaymentsFromDB).toHaveBeenCalledWith({
      productTypes: ["DSA_YATRA", "ONCAMPUS"],
      status: undefined,
      fulfillmentStatus: undefined,
      search: undefined,
      page: 1,
      limit: 20,
    });
  });

  it("passes filters, search and paging through", async () => {
    await get({
      productType: "ONCAMPUS",
      status: "SUCCESS",
      fulfillmentStatus: "FAILED",
      q: "  priya@  ",
      page: "3",
      limit: "500",
    });

    expect(mockGetAdminPaymentsFromDB).toHaveBeenCalledWith({
      productTypes: ["ONCAMPUS"],
      status: "SUCCESS",
      fulfillmentStatus: "FAILED",
      search: "priya@",
      page: 3,
      limit: 100,
    });
  });

  it.each([
    [{ productType: "INTERVIEW_SHEET" }, "Invalid productType"],
    [{ status: "PAID" }, "Invalid status"],
    [{ fulfillmentStatus: "MAYBE" }, "Invalid fulfillmentStatus"],
    [{ q: "x".repeat(101) }, "Search is too long"],
  ])("rejects %o", async (query, message) => {
    const res = await get(query);

    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData()).message).toBe(message);
    expect(mockGetAdminPaymentsFromDB).not.toHaveBeenCalled();
  });

  it("rejects other methods", async () => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "DELETE",
    });
    await handler(req, res);

    expect(res._getStatusCode()).toBe(405);
  });
});
