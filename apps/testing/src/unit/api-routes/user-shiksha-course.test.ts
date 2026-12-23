import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAwardPoints = vi.fn();
const mockUpdateUserCourseChapterInDB = vi.fn();
const mockLoadCourseForViewer = vi.fn();

const courseWithAccess = (lockedStepIds: string[] = []) => ({
  data: {
    _id: "course-1",
    chapters: [{ _id: "chapter-1" }, { _id: "chapter-2" }],
    access: { lockedStepIds },
  },
});

const mockNotifyCourseCompleted = vi.fn();

vi.mock("../../../../api/src/lib/services/learnerEmails", () => ({
  notifyCourseCompleted: (...args: unknown[]) =>
    mockNotifyCourseCompleted(...args),
}));

vi.mock("../../../../api/src/lib/database", () => ({
  awardPoints: (...args: unknown[]) => mockAwardPoints(...args),
  updateUserCourseChapterInDB: (...args: unknown[]) =>
    mockUpdateUserCourseChapterInDB(...args),
}));

vi.mock("../../../../api/src/lib/utils", () => ({
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("../../../../api/src/lib/constants", () => ({
  apiStatusCodes: {
    OKAY: 200,
    BAD_REQUEST: 400,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
    METHOD_NOT_ALLOWED: 405,
  },
}));

vi.mock("../../../../api/src/lib/services/shiksha/courseAccess", () => ({
  loadCourseForViewer: (...args: unknown[]) => mockLoadCourseForViewer(...args),
}));

vi.mock("../../../../api/src/middleware/userAuth", () => ({
  getOptionalUserId: () => "user-1",
}));

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (
    fn: (req: NextApiRequest, res: NextApiResponse) => unknown,
  ) => fn,
}));

vi.mock("../../../../api/src/lib/services/admin-cache", () => ({
  isAdminEmail: vi.fn().mockResolvedValue(false),
}));

vi.mock("../../../../api/src/middleware/admin", () => ({
  verifyAuthenticatedUser: vi.fn().mockImplementation((req) => {
    const userId = req.query?.userId || req.body?.userId || "user-1";
    return {
      sub: userId,
      email: "test@example.com",
      name: "Test User",
      type: "access",
    };
  }),
  withUserAuth: (handler: any) => handler,
  isAdminEmail: vi.fn().mockResolvedValue(false),
}));

import handler from "../../../../api/src/pages/api/v1/user/shiksha/course";

describe("User Shiksha Course API Route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAwardPoints.mockResolvedValue(undefined);
    mockLoadCourseForViewer.mockResolvedValue(courseWithAccess());
  });

  it("refuses a Locked Step with 403 and saves nothing", async () => {
    mockLoadCourseForViewer.mockResolvedValue(courseWithAccess(["chapter-1"]));

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(403);
    expect(mockUpdateUserCourseChapterInDB).not.toHaveBeenCalled();
    expect(mockAwardPoints).not.toHaveBeenCalled();
  });

  it("decides access for the learner, never as an admin", async () => {
    mockUpdateUserCourseChapterInDB.mockResolvedValue({ data: {} });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(mockLoadCourseForViewer).toHaveBeenCalledWith(
      expect.objectContaining({
        courseId: "course-1",
        viewer: { userId: "user-1", isAdmin: false },
      }),
    );
  });

  it("returns 404 for a chapter that isn't in the course", async () => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "not-a-chapter",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(404);
    expect(mockUpdateUserCourseChapterInDB).not.toHaveBeenCalled();
  });

  it("rejects non-PATCH with 400", async () => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    const data = JSON.parse(res._getData());
    expect(data.message).toContain("Method");
  });

  it("returns 200 on successful chapter update", async () => {
    mockUpdateUserCourseChapterInDB.mockResolvedValue({
      data: { updated: true },
      error: null,
    });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const data = JSON.parse(res._getData());
    expect(data.status).toBe(true);
    expect(data.message).toBe("Chapter status updated successfully");
  });

  it("returns 500 when update errors", async () => {
    mockUpdateUserCourseChapterInDB.mockResolvedValue({
      data: null,
      error: new Error("Update failed"),
    });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    const data = JSON.parse(res._getData());
    expect(data.message).toBe("Failed to update chapter status");
  });

  it("calls gamification with correct args when isCompleted true", async () => {
    mockUpdateUserCourseChapterInDB.mockResolvedValue({
      data: { updated: true },
      error: null,
    });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(mockAwardPoints).toHaveBeenCalledWith({
      isCompleted: true,
      userId: "user-1",
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
    });
  });

  it.each([
    ["finishes the course", true, true, 1],
    ["leaves the course unfinished", true, false, 0],
    ["un-ticks a chapter", false, true, 0],
  ])(
    "sends a Completion Email only when the tick finishes the course (%s)",
    async (_label, isCompleted, courseComplete, calls) => {
      mockUpdateUserCourseChapterInDB.mockResolvedValue({
        data: { isCompleted: courseComplete },
      });
      const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
        method: "PATCH",
        body: {
          userId: "user-1",
          courseId: "course-1",
          chapterId: "chapter-1",
          isCompleted,
        },
      });

      await handler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(mockNotifyCourseCompleted).toHaveBeenCalledTimes(calls);
      if (calls) {
        expect(mockNotifyCourseCompleted).toHaveBeenCalledWith(
          "user-1",
          "course-1",
        );
      }
    },
  );

  it("calls gamification with isCompleted false", async () => {
    mockUpdateUserCourseChapterInDB.mockResolvedValue({
      data: { updated: true },
      error: null,
    });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: false,
      },
    });

    await handler(req, res);

    expect(mockAwardPoints).toHaveBeenCalledWith({
      isCompleted: false,
      userId: "user-1",
      actionType: "COMPLETE_COURSE_CHAPTER",
      itemId: "chapter-1",
    });
  });

  it("returns 500 on internal error", async () => {
    mockUpdateUserCourseChapterInDB.mockRejectedValue(
      new Error("Unexpected error"),
    );

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    const data = JSON.parse(res._getData());
    expect(data.message).toContain("Failed to update chapter status");
  });

  it("returns updated data on 200", async () => {
    const updatedData = { chapterId: "chapter-1", isCompleted: true };
    mockUpdateUserCourseChapterInDB.mockResolvedValue({
      data: updatedData,
      error: null,
    });

    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "PATCH",
      body: {
        userId: "user-1",
        courseId: "course-1",
        chapterId: "chapter-1",
        isCompleted: true,
      },
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const data = JSON.parse(res._getData());
    expect(data.status).toBe(true);
    expect(data.data).toEqual(updatedData);
  });
});
