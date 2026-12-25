import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAddPlaylistToDB = vi.fn();
const mockAddUserPlaylistToDB = vi.fn();
const mockCheckPlaylistExistsByID = vi.fn();
const mockUpdateReferredByInPlaylist = vi.fn();
const mockUpdateTagsInPlaylist = vi.fn();

vi.mock("../../../../api/src/lib/constants", () => ({
  apiStatusCodes: {
    OKAY: 200,
    RESOURCE_CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    INTERNAL_SERVER_ERROR: 500,
  },
}));

vi.mock("../../../../api/src/lib/database", () => ({
  addPlaylistToDB: (...args: unknown[]) => mockAddPlaylistToDB(...args),
  addUserPlaylistToDB: (...args: unknown[]) => mockAddUserPlaylistToDB(...args),
  checkPlaylistExistsByID: (...args: unknown[]) =>
    mockCheckPlaylistExistsByID(...args),
  getPlaylistsFromDB: vi.fn(),
  updateReferredByInPlaylist: (...args: unknown[]) =>
    mockUpdateReferredByInPlaylist(...args),
  updateTagsInPlaylist: (...args: unknown[]) =>
    mockUpdateTagsInPlaylist(...args),
}));

vi.mock("../../../../api/src/lib/utils", () => ({
  extractPlaylistId: (url: string) =>
    url?.includes("list=") ? url.split("list=")[1] : null,
  fetchPlaylistData: vi.fn(),
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("../../../../api/src/middleware/requestLogger", async () => {
  const { withApiHandlerMock } =
    await import("../../test-utils/api-handler-mock");
  return { withApiHandler: withApiHandlerMock };
});

import bulkHandler from "../../../../api/src/pages/api/v1/youfocus/bulk";
import addHandler from "../../../../api/src/pages/api/v1/youfocus/index";
import { bearerFor } from "../../test-utils/auth-token";

const PLAYLIST = { _id: "000000000000000000000001", playlistId: "PL1" };
const URL = "https://www.youtube.com/playlist?list=PL1";
const USER_ID = "000000000000000000000002";
const OTHER_USER_ID = "000000000000000000000003";

const routes = [
  { name: "POST /youfocus", handler: addHandler, body: { playlistUrl: URL } },
  {
    name: "POST /youfocus/bulk",
    handler: bulkHandler,
    body: { playlists: [{ playlistUrl: URL }] },
  },
];

describe.each(routes)("YouFocus add — $name", ({ handler, body }) => {
  const post = (query: Record<string, string>, headers = {}) =>
    createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      query,
      headers,
      body,
    });

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckPlaylistExistsByID.mockResolvedValue({ data: PLAYLIST });
    mockAddUserPlaylistToDB.mockResolvedValue({ data: {}, error: null });
    mockUpdateReferredByInPlaylist.mockResolvedValue({ data: {} });
  });

  it("returns 401 and adds nothing to a user's list without a signed-in user", async () => {
    const { req, res } = post({ userId: USER_ID });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(mockAddUserPlaylistToDB).not.toHaveBeenCalled();
    expect(mockUpdateReferredByInPlaylist).not.toHaveBeenCalled();
  });

  it("returns 403 when the userId in the URL is someone else's", async () => {
    const { req, res } = post(
      { userId: OTHER_USER_ID },
      { authorization: bearerFor(USER_ID) },
    );

    await handler(req, res);

    expect(res._getStatusCode()).toBe(403);
    expect(mockAddUserPlaylistToDB).not.toHaveBeenCalled();
  });

  it("adds the playlist to the signed-in user's own list", async () => {
    const { req, res } = post(
      { userId: USER_ID },
      { authorization: bearerFor(USER_ID) },
    );

    await handler(req, res);

    expect(res._getStatusCode()).toBeLessThan(300);
    expect(mockAddUserPlaylistToDB).toHaveBeenCalledWith(USER_ID, PLAYLIST._id);
  });

  it("still adds to the catalogue only when no userId is given", async () => {
    const { req, res } = post({});

    await handler(req, res);

    expect(res._getStatusCode()).toBeLessThan(300);
    expect(mockAddUserPlaylistToDB).not.toHaveBeenCalled();
    expect(mockUpdateReferredByInPlaylist).toHaveBeenCalledWith(
      PLAYLIST._id,
      true,
    );
  });
});
