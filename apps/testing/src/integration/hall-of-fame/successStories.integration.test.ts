/**
 * Success Stories (integration, in-memory MongoDB): the real API routes, from a learner's
 * submission through admin review to the public Hall of Fame list.
 */
import { signAccessToken } from "@api/lib/auth/jwt";
import { SuccessStory, User } from "@api/lib/database/models";
import adminReviewHandler from "@api/pages/api/v1/admin/hall-of-fame/stories/[id]";
import adminListHandler from "@api/pages/api/v1/admin/hall-of-fame/stories/index";
import storiesHandler from "@api/pages/api/v1/hall-of-fame/stories";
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

const ADMIN_EMAIL = "admin@tbe.dev";

vi.mock("@api/middleware/requestLogger", () => ({
  withApiHandler: (handler: unknown) => handler,
}));

vi.mock("@api/middleware/admin", () => ({
  ensureAdminAccess: (req: NextApiRequest & { adminUser?: unknown }) => {
    req.adminUser = { id: "admin-id", email: ADMIN_EMAIL };
    return Promise.resolve(true);
  },
}));

const PRIYA_ID = oid();
const PHOTO = "https://lh3.googleusercontent.com/a/priya";
const STORY = {
  title: "Landed my first SDE role at Swiggy",
  story:
    "I followed the DSA sheets every day for four months and built two projects to talk about in interviews.",
  link: "https://www.linkedin.com/posts/priya-sharma_swiggy",
};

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
  return { status: res._getStatusCode(), body: res._getJSONData() };
};

let priyaToken = "";
const submit = (body: Record<string, unknown> = STORY, token = priyaToken) =>
  call(storiesHandler, { method: "POST", token, body });
const publicStories = async () =>
  (await call(storiesHandler, { method: "GET" })).body.data;
const review = (id: string, status: string) =>
  call(adminReviewHandler, {
    method: "PATCH",
    query: { id },
    body: { status },
  });

describe("Success Stories (integration)", () => {
  let stop: () => Promise<void>;

  beforeAll(async () => {
    process.env.AUTH_JWT_SECRET ||= "hall-of-fame-test-secret";
    priyaToken = signAccessToken({
      sub: PRIYA_ID.toString(),
      email: "priya@example.com",
      name: "Priya Sharma",
    });
    stop = await startMongo("hall_of_fame_stories");
  }, 180_000);

  afterAll(async () => stop?.(), 30_000);

  beforeEach(async () => {
    await clearCollections();
    await User.collection.insertOne({
      _id: PRIYA_ID,
      name: "Priya Sharma",
      email: "priya@example.com",
      image: PHOTO,
    });
  });

  it("keeps a learner's story off the Hall of Fame until an admin approves it", async () => {
    const submitted = await submit();
    expect(submitted).toMatchObject({
      status: 201,
      body: { status: true, data: { status: "pending" } },
    });
    const { id } = submitted.body.data;
    expect(await publicStories()).toEqual([]);

    const pending = await call(adminListHandler, {
      method: "GET",
      query: { status: "pending" },
    });
    expect(pending.body.data).toEqual([
      expect.objectContaining({
        id,
        name: "Priya Sharma",
        email: "priya@example.com",
        status: "pending",
      }),
    ]);

    expect(await review(id, "approved")).toMatchObject({
      status: 200,
      body: { data: { status: "approved", reviewedBy: ADMIN_EMAIL } },
    });
    // Exactly these fields: never the learner's email or account id.
    expect(await publicStories()).toEqual([
      {
        id,
        name: "Priya Sharma",
        photoUrl: PHOTO,
        ...STORY,
        approvedAt: expect.any(String),
      },
    ]);
  });

  it("takes a story off the Hall of Fame when an admin rejects it", async () => {
    const { id } = (await submit()).body.data;
    await review(id, "approved");
    expect(await review(id, "rejected")).toMatchObject({ status: 200 });

    expect(await publicStories()).toEqual([]);
    const rejected = await call(adminListHandler, {
      method: "GET",
      query: { status: "rejected" },
    });
    expect(rejected.body.data).toEqual([
      expect.objectContaining({ id, status: "rejected" }),
    ]);
    expect(await review(id, "published")).toMatchObject({ status: 400 });
    expect(await review(oid().toString(), "approved")).toMatchObject({
      status: 404,
    });
  });

  it("only takes stories from logged-in learners, with a real title, story and web link", async () => {
    expect(await submit(STORY, "")).toMatchObject({ status: 401 });

    const invalid = await submit({
      title: "Hi",
      story: "Too short.",
      link: "javascript:alert(1)",
    });
    expect(invalid).toMatchObject({
      status: 400,
      body: {
        error: {
          title: expect.any(String),
          story: expect.any(String),
          link: expect.any(String),
        },
      },
    });
    expect(await SuccessStory.countDocuments()).toBe(0);

    expect(await submit({ ...STORY, link: "" })).toMatchObject({ status: 201 });
    expect(await SuccessStory.findOne().lean()).toMatchObject({ link: null });
  });

  it("lets a learner have at most 3 stories waiting for review", async () => {
    for (let count = 0; count < 3; count++) {
      expect(await submit()).toMatchObject({ status: 201 });
    }
    expect(await submit()).toMatchObject({
      status: 400,
      body: { message: expect.stringContaining("waiting for review") },
    });
    expect(await SuccessStory.countDocuments()).toBe(3);
  });
});
