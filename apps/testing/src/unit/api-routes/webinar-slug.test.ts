import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDeleteAWebinarFromDB = vi.fn();
const mockGetWebinarDetailsFromDB = vi.fn();
const mockUpdateWebinarInDB = vi.fn();

vi.mock("../../../../api/src/lib/constants", () => ({
  apiStatusCodes: {
    OKAY: 200,
    BAD_REQUEST: 400,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
  },
}));

vi.mock("../../../../api/src/lib/database", () => ({
  checkUserRegistrationInWebinarDB: vi.fn(),
  deleteAWebinarFromDB: (...args: unknown[]) =>
    mockDeleteAWebinarFromDB(...args),
  getWebinarDetailsFromDB: (...args: unknown[]) =>
    mockGetWebinarDetailsFromDB(...args),
  updateWebinarInDB: (...args: unknown[]) => mockUpdateWebinarInDB(...args),
}));

vi.mock("../../../../api/src/lib/utils", () => ({
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("../../../../api/src/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

import handler from "../../../../api/src/pages/api/v1/webinar/[slug]/index";
import { adminGuardMock } from "../../test-utils/api-handler-mock";

describe("Webinar API — /api/v1/webinar/[slug]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminGuardMock.mockResolvedValue(true);
  });

  it("does not delete the webinar when the caller is not an admin", async () => {
    adminGuardMock.mockResolvedValue(false);
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "DELETE",
      query: { slug: "intro" },
    });

    await handler(req, res);

    expect(adminGuardMock).toHaveBeenCalledTimes(1);
    expect(mockDeleteAWebinarFromDB).not.toHaveBeenCalled();
  });

  it("deletes the webinar for an admin", async () => {
    mockDeleteAWebinarFromDB.mockResolvedValue({ error: null });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "DELETE",
      query: { slug: "intro" },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(mockDeleteAWebinarFromDB).toHaveBeenCalledWith("intro");
  });

  it("does not update the webinar when the caller is not an admin", async () => {
    adminGuardMock.mockResolvedValue(false);
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      query: { slug: "intro" },
      body: { title: "Hijacked", link: "https://evil.example" },
    });

    await handler(req, res);

    expect(adminGuardMock).toHaveBeenCalledTimes(1);
    expect(mockUpdateWebinarInDB).not.toHaveBeenCalled();
  });

  it("serves GET without the admin guard", async () => {
    mockGetWebinarDetailsFromDB.mockResolvedValue({
      data: { slug: "intro" },
      error: null,
    });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "GET",
      query: { slug: "intro" },
    });

    await handler(req, res);

    expect(adminGuardMock).not.toHaveBeenCalled();
    expect(res._getStatusCode()).toBe(200);
  });
});
