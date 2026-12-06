import type { NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetDSAQuestionsGroupedByTopic = vi.fn();
const mockGetDSASheetMetadataFromDB = vi.fn();
const mockCheckPaymentStatusFromDB = vi.fn();
const mockIsAdminRequest = vi.fn();

vi.mock("@/lib/database", () => ({
  getDSAQuestionsGroupedByTopic: (...args: unknown[]) =>
    mockGetDSAQuestionsGroupedByTopic(...args),
  getDSASheetMetadataFromDB: (...args: unknown[]) =>
    mockGetDSASheetMetadataFromDB(...args),
  checkPaymentStatusFromDB: (...args: unknown[]) =>
    mockCheckPaymentStatusFromDB(...args),
}));

vi.mock("@/middleware/admin", () => ({
  isAdminRequest: (...args: unknown[]) => mockIsAdminRequest(...args),
}));

vi.mock("@/middleware/api", () => ({
  connectDB: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/utils/cors", () => ({
  cors: vi.fn().mockResolvedValue(undefined),
}));

import handler from "@api/pages/api/v1/interview-prep/index";

import { bearerFor } from "../../test-utils/auth-token";

const easyQuestion = (i: number) => ({
  _id: `q${i}`,
  title: `Two Sum ${i}`,
  difficulty: "EASY",
  answer: `answer ${i}`,
  sections: { approach: `approach ${i}` },
  resources: { video: `video ${i}` },
  notes: "",
});

const groupedTopics = () => ({
  domain: "GENERAL",
  filters: {},
  topics: [
    {
      topic: "ARRAYS",
      questions: [1, 2, 3, 4, 5].map(easyQuestion),
      count: 5,
    },
  ],
  totalQuestions: 5,
});

const callDSAMode = async ({
  headers = {},
  query = {},
}: {
  headers?: Record<string, string>;
  query?: Record<string, string>;
} = {}) => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "GET",
    headers,
    query: { roadmap: "DSA", ...query },
  });
  await handler(req, res);
  return { status: res._getStatusCode(), body: JSON.parse(res._getData()) };
};

const answersIn = (body: {
  data: { topics: { questions: { answer?: string }[] }[] };
}) => body.data.topics[0].questions.map((q) => q.answer ?? null);

describe("GET /interview-prep?roadmap=DSA paywall", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDSAQuestionsGroupedByTopic.mockResolvedValue({
      data: groupedTopics(),
    });
    mockCheckPaymentStatusFromDB.mockResolvedValue({
      data: { purchased: false },
    });
    mockIsAdminRequest.mockResolvedValue(false);
  });

  it("serves only the free tier to anonymous visitors", async () => {
    const { status, body } = await callDSAMode();

    expect(status).toBe(200);
    expect(answersIn(body)).toEqual([
      "answer 1",
      "answer 2",
      "answer 3",
      null,
      null,
    ]);
    expect(body.data.topics[0].questions[4]).toMatchObject({
      isLocked: true,
      title: "Two Sum 5",
    });
    expect(body.data.topics[0].questions[4].sections).toBeUndefined();
    expect(body.data.topics[0].questions[4].resources).toBeUndefined();
  });

  it("serves every answer to a signed-in owner of DSA Yatra", async () => {
    mockCheckPaymentStatusFromDB.mockImplementation(
      async (_userId: string, _productId: string, productType: string) => ({
        data: { purchased: productType === "DSA_YATRA" },
      }),
    );

    const { body } = await callDSAMode({
      headers: { authorization: bearerFor("owner_1") },
    });

    expect(answersIn(body)).toEqual([1, 2, 3, 4, 5].map((i) => `answer ${i}`));
    expect(mockCheckPaymentStatusFromDB).toHaveBeenCalledWith(
      "owner_1",
      "lifetime",
      "DSA_YATRA",
    );
  });

  it("serves every answer to a signed-in owner of On-Campus", async () => {
    mockCheckPaymentStatusFromDB.mockImplementation(
      async (_userId: string, _productId: string, productType: string) => ({
        data: { purchased: productType === "ONCAMPUS" },
      }),
    );

    const { body } = await callDSAMode({
      headers: { authorization: bearerFor("owner_2") },
    });

    expect(answersIn(body)).not.toContain(null);
  });

  it("serves every answer to an admin", async () => {
    mockIsAdminRequest.mockResolvedValue(true);

    const { body } = await callDSAMode();

    expect(answersIn(body)).not.toContain(null);
  });

  it("ignores a userId query parameter", async () => {
    mockCheckPaymentStatusFromDB.mockResolvedValue({
      data: { purchased: true },
    });

    const { body } = await callDSAMode({ query: { userId: "paying_user" } });

    expect(answersIn(body)).toContain(null);
    expect(mockCheckPaymentStatusFromDB).not.toHaveBeenCalled();
  });

  it("leaves the metadata response unchanged", async () => {
    mockGetDSASheetMetadataFromDB.mockResolvedValue({
      data: { domains: ["GENERAL"] },
    });

    const { status, body } = await callDSAMode({
      query: { metadata: "true" },
    });

    expect(status).toBe(200);
    expect(body.data).toEqual({ domains: ["GENERAL"] });
    expect(mockGetDSAQuestionsGroupedByTopic).not.toHaveBeenCalled();
  });
});
