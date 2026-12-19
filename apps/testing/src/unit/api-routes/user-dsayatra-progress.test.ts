import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDsaQuestionExistsInDB = vi.fn();
const mockGetDsaYatraProgressFromDB = vi.fn();
const mockPatchDsaYatraQuestionCompletionInDB = vi.fn();
const mockMergeDsaYatraProgressInDB = vi.fn();
const mockAwardPoints = vi.fn();

vi.mock("../../../../api/src/lib/constants", () => ({
  apiStatusCodes: {
    OKAY: 200,
    BAD_REQUEST: 400,
    NOT_FOUND: 404,
    INTERNAL_SERVER_ERROR: 500,
  },
}));

vi.mock("../../../../api/src/lib/database", () => ({
  dsaQuestionExistsInDB: (...args: unknown[]) =>
    mockDsaQuestionExistsInDB(...args),
  getDsaYatraProgressFromDB: (...args: unknown[]) =>
    mockGetDsaYatraProgressFromDB(...args),
  patchDsaYatraQuestionCompletionInDB: (...args: unknown[]) =>
    mockPatchDsaYatraQuestionCompletionInDB(...args),
  mergeDsaYatraProgressInDB: (...args: unknown[]) =>
    mockMergeDsaYatraProgressInDB(...args),
  awardPoints: (...args: unknown[]) => mockAwardPoints(...args),
}));

vi.mock("../../../../api/src/lib/utils", () => ({
  sendAPIResponse: (payload: unknown) => payload,
}));

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (
    fn: (req: NextApiRequest, res: NextApiResponse) => Promise<void>,
  ) => fn,
}));

vi.mock("../../../../api/src/middleware/admin", () => ({
  withUserAuth: (handler: any) => handler,
}));

vi.mock("../../../../api/src/middleware/userAuth", () => ({
  getAuthenticatedUserId: (req: NextApiRequest) =>
    req.body?.userId || req.query?.userId,
  verifyOwnership: () => true,
}));

import handler from "../../../../api/src/pages/api/v1/user/dsayatra/progress";

const USER_ID = "507f1f77bcf86cd799439011";
const QUESTION_ID = "65a1b2c3d4e5f6a7b8c9d0e1";

const patch = async (body: Record<string, unknown>) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "PATCH",
    body: { userId: USER_ID, ...body },
  });
  await handler(req, res);
  return res;
};

describe("PATCH /user/dsayatra/progress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDsaYatraProgressFromDB.mockResolvedValue({
      data: { completedQuestionIds: [], solvedToday: 0 },
    });
    mockPatchDsaYatraQuestionCompletionInDB.mockResolvedValue({
      data: { completedQuestionIds: [QUESTION_ID], solvedToday: 1 },
    });
    mockAwardPoints.mockResolvedValue({ pointsEarned: 10 });
  });

  it("returns 404 and awards nothing when the question doesn't exist", async () => {
    mockDsaQuestionExistsInDB.mockResolvedValue(false);

    const res = await patch({ questionId: "fake-1", isCompleted: true });

    expect(res._getStatusCode()).toBe(404);
    expect(res._getJSONData().message).toBe("DSA question not found");
    expect(mockPatchDsaYatraQuestionCompletionInDB).not.toHaveBeenCalled();
    expect(mockAwardPoints).not.toHaveBeenCalled();
  });

  it("marks a real question done and awards points once", async () => {
    mockDsaQuestionExistsInDB.mockResolvedValue(true);

    const res = await patch({ questionId: QUESTION_ID, isCompleted: true });

    expect(res._getStatusCode()).toBe(200);
    expect(mockDsaQuestionExistsInDB).toHaveBeenCalledWith(QUESTION_ID);
    expect(mockPatchDsaYatraQuestionCompletionInDB).toHaveBeenCalledWith(
      USER_ID,
      QUESTION_ID,
      true,
    );
    expect(mockAwardPoints).toHaveBeenCalledTimes(1);
    expect(mockAwardPoints).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: "COMPLETE_QUESTION",
        itemId: QUESTION_ID,
      }),
    );
  });

  it("lets a learner un-mark any id without the existence check", async () => {
    const res = await patch({ questionId: "fake-1", isCompleted: false });

    expect(res._getStatusCode()).toBe(200);
    expect(mockDsaQuestionExistsInDB).not.toHaveBeenCalled();
  });
});
