import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { createMocks } from "node-mocks-http";
import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "../../../../api/src/pages/api/v1/dsayatra/onboarding";

const mockWaitUntil = vi.fn();
const mockSendExternalEmail = vi.fn();
const mockGetDYUserByIdFromDB = vi.fn();
const mockUpdateDYUserByIdInDB = vi.fn();

vi.mock("@vercel/functions", () => ({
  waitUntil: (...args: unknown[]) => mockWaitUntil(...args),
}));

vi.mock("../../../../api/src/lib/services", () => ({
  emailTriggerService: {
    sendExternalEmail: (...args: unknown[]) => mockSendExternalEmail(...args),
  },
}));

vi.mock("../../../../api/src/middleware/requestLogger", () => ({
  withApiHandler: (fn: NextApiHandler) => fn,
}));

vi.mock("../../../../api/src/lib/database", () => ({
  buildUserSocialProfileUpdate: (fields: Record<string, unknown>) => fields,
  getDYUserByIdFromDB: (...args: unknown[]) => mockGetDYUserByIdFromDB(...args),
  updateDYUserByIdInDB: (...args: unknown[]) =>
    mockUpdateDYUserByIdInDB(...args),
}));

const onboard = async () => {
  const { req, res } = createMocks<NextApiRequest, NextApiResponse>({
    method: "POST",
    body: {
      userId: "u1",
      name: "Ada Lovelace",
      username: "ada",
      timeline: "6Months",
      target: "Startups",
    },
  });
  await handler(req, res);
  return res;
};

describe("POST /api/v1/dsayatra/onboarding — onboarding email on Vercel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDYUserByIdFromDB.mockResolvedValue({
      data: { _id: "u1", dsaYatra: { dyOnboarded: false } },
    });
    mockUpdateDYUserByIdInDB.mockResolvedValue({
      data: { _id: "u1", email: "ada@example.com", name: "Ada Lovelace" },
    });
  });

  it("keeps the function alive until the email send settles, so it isn't frozen mid-request", async () => {
    let finishSend: (value: { success: boolean }) => void = () => {};
    mockSendExternalEmail.mockReturnValue(
      new Promise((resolve) => {
        finishSend = resolve;
      }),
    );

    const res = await onboard();

    expect(res._getStatusCode()).toBe(200);
    expect(mockSendExternalEmail).toHaveBeenCalledTimes(1);
    expect(mockWaitUntil).toHaveBeenCalledTimes(1);

    const kept = mockWaitUntil.mock.calls[0][0] as Promise<unknown>;
    let settled = false;
    void kept.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    finishSend({ success: true });
    await kept;
    expect(settled).toBe(true);
  });

  it("hands waitUntil a promise that never rejects when the send fails", async () => {
    mockSendExternalEmail.mockRejectedValue(new Error("timeout"));

    const res = await onboard();

    expect(res._getStatusCode()).toBe(200);
    const kept = mockWaitUntil.mock.calls[0][0] as Promise<unknown>;
    await expect(kept).resolves.toBeUndefined();
  });

  it("sends no email (and keeps nothing alive) for an already onboarded user", async () => {
    mockGetDYUserByIdFromDB.mockResolvedValue({
      data: { _id: "u1", dsaYatra: { dyOnboarded: true } },
    });

    await onboard();

    expect(mockSendExternalEmail).not.toHaveBeenCalled();
    expect(mockWaitUntil).not.toHaveBeenCalled();
  });
});
