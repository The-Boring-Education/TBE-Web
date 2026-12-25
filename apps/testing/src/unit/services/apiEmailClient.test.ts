import type * as ApiConstants from "@api/lib/constants";
import { describe, expect, it, vi } from "vitest";

const mockAxiosPost = vi.fn();
vi.mock("axios", () => ({
  default: { post: (...args: unknown[]) => mockAxiosPost(...args) },
}));

vi.mock("@api/lib/constants", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiConstants>();
  return {
    ...actual,
    envConfig: {
      ...actual.envConfig,
      EMAIL_SERVICE_URL: "https://email.test",
      EMAIL_API_KEY: "key",
    },
  };
});

import { emailClient } from "@api/lib/services/client";

const email = {
  from_email: "hi@example.com",
  to_email: "priya@example.com",
  subject: "Hi",
  html_content: "<p>Hi</p>",
};

describe("API emailClient timeout flag", () => {
  it.each(["ECONNABORTED", "ETIMEDOUT"])(
    "flags a %s timeout so the outcome is known to be unknown",
    async (code) => {
      mockAxiosPost.mockRejectedValueOnce({ code, message: "timeout" });
      expect(await emailClient.sendEmail(email)).toMatchObject({
        success: false,
        timedOut: true,
      });
    },
  );

  it("leaves timedOut unset for rejections", async () => {
    mockAxiosPost.mockRejectedValueOnce({
      message: "Request failed",
      response: { status: 400, data: { message: "bad address" } },
    });
    const result = await emailClient.sendEmail(email);
    expect(result).toMatchObject({ success: false, error: "bad address" });
    expect(result.timedOut).toBeUndefined();
  });
});
