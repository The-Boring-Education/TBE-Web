import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDeletePlaylistFromDB = vi.fn();
const mockGetPlaylistByIdFromDB = vi.fn();
const mockUpdateUserPlaylistData = vi.fn();

vi.mock("../../../../api/src/lib/constants", () => ({
  apiStatusCodes: {
    OKAY: 200,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
  },
}));

vi.mock("../../../../api/src/lib/database", () => ({
  deletePlaylistFromDB: (...args: unknown[]) =>
    mockDeletePlaylistFromDB(...args),
  getPlaylistByIdFromDB: (...args: unknown[]) =>
    mockGetPlaylistByIdFromDB(...args),
  updateUserPlaylistData: (...args: unknown[]) =>
    mockUpdateUserPlaylistData(...args),
}));

vi.mock("../../../../api/src/lib/utils", () => ({
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("../../../../api/src/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

import handler from "../../../../api/src/pages/api/v1/youfocus/[playlistId]/index";
import { adminGuardMock } from "../../test-utils/api-handler-mock";
import { bearerFor } from "../../test-utils/auth-token";

const PLAYLIST_ID = "000000000000000000000001";
const USER_ID = "000000000000000000000002";
const OTHER_USER_ID = "000000000000000000000003";

describe("YouFocus playlist API — /api/v1/youfocus/[playlistId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminGuardMock.mockResolvedValue(true);
  });

  it("does not delete the playlist when the caller is not an admin", async () => {
    adminGuardMock.mockResolvedValue(false);
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "DELETE",
      query: { playlistId: PLAYLIST_ID },
    });

    await handler(req, res);

    expect(adminGuardMock).toHaveBeenCalledTimes(1);
    expect(mockDeletePlaylistFromDB).not.toHaveBeenCalled();
  });

  it("deletes the playlist for an admin", async () => {
    mockDeletePlaylistFromDB.mockResolvedValue({
      data: { _id: PLAYLIST_ID },
      error: null,
    });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "DELETE",
      query: { playlistId: PLAYLIST_ID },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(mockDeletePlaylistFromDB).toHaveBeenCalledWith(PLAYLIST_ID);
  });

  it("serves GET without the admin guard", async () => {
    mockGetPlaylistByIdFromDB.mockResolvedValue({
      data: { _id: PLAYLIST_ID },
      error: null,
    });
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "GET",
      query: { playlistId: PLAYLIST_ID },
    });

    await handler(req, res);

    expect(adminGuardMock).not.toHaveBeenCalled();
    expect(res._getStatusCode()).toBe(200);
  });

  describe("PATCH (learning time and recommendation)", () => {
    const patch = (headers: Record<string, string>, userId = USER_ID) =>
      createMocks<NextApiRequest, NextApiResponse>({
        method: "PATCH",
        query: { playlistId: PLAYLIST_ID, userId },
        headers,
        body: { learningTime: 30 },
      });

    it("returns 401 and changes nothing without a signed-in user", async () => {
      const { req, res } = patch({});

      await handler(req, res);

      expect(res._getStatusCode()).toBe(401);
      expect(mockUpdateUserPlaylistData).not.toHaveBeenCalled();
    });

    it("returns 403 when the userId in the URL is someone else's", async () => {
      const { req, res } = patch(
        { authorization: bearerFor(USER_ID) },
        OTHER_USER_ID,
      );

      await handler(req, res);

      expect(res._getStatusCode()).toBe(403);
      expect(mockUpdateUserPlaylistData).not.toHaveBeenCalled();
    });

    it("updates the signed-in user's own playlist", async () => {
      mockUpdateUserPlaylistData.mockResolvedValue({ data: {}, error: null });
      const { req, res } = patch({ authorization: bearerFor(USER_ID) });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(mockUpdateUserPlaylistData).toHaveBeenCalledWith(
        USER_ID,
        PLAYLIST_ID,
        undefined,
        30,
      );
      expect(adminGuardMock).not.toHaveBeenCalled();
    });
  });
});
