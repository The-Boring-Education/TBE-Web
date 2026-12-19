import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  adminGuardMock,
  withApiHandlerMock,
} from "../../test-utils/api-handler-mock";

const mockUpdateMany = vi.fn();
const mockAddQuestion = vi.fn();

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (...args: Parameters<typeof withApiHandlerMock>) =>
    withApiHandlerMock(...args),
}));
vi.mock("../../../../api/src/lib/database", () => ({
  InterviewSheet: {
    updateMany: (...args: unknown[]) => mockUpdateMany(...args),
  },
  addQuestionToInterviewSheetInDB: (...args: unknown[]) =>
    mockAddQuestion(...args),
}));

import addQuestionHandler from "../../../../api/src/pages/api/v1/interview-prep/[sheetId]/question/index";
import companyTypesHandler from "../../../../api/src/pages/api/v1/interview-prep/company-types/update";

/** Interview content writes were open to anonymous callers; they are admin (or pipeline secret) only now. */
describe("interview content write routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminGuardMock.mockImplementation(
      async (_req: NextApiRequest, res: NextApiResponse) => {
        res.status(401).json({ status: false });
        return false;
      },
    );
  });

  it.each([
    [
      "company types",
      companyTypesHandler,
      { questionIds: ["q1"], companyTypes: ["FAANG"] },
      {},
    ],
    [
      "add question",
      addQuestionHandler,
      { title: "T", question: "Q", answer: "A" },
      { sheetId: "sheet-1" },
    ],
  ])("rejects anonymous %s updates", async (_name, handler, body, query) => {
    const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
      method: "POST",
      body,
      query,
    });

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(mockUpdateMany).not.toHaveBeenCalled();
    expect(mockAddQuestion).not.toHaveBeenCalled();
  });
});
