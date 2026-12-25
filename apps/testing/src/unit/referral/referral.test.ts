import { generateReferralCode } from "@api/lib/utils/referralCode";
import { REFERRAL_CODE_REGEX } from "@tbe/constants";
import {
  buildReferralShareUrl,
  maskRefereeName,
  normalizeReferralCode,
  normalizeReferralEmail,
} from "@tbe/utils/referral";
import { describe, expect, it } from "vitest";

describe("normalizeReferralCode", () => {
  it("trims and uppercases a valid code", () => {
    expect(normalizeReferralCode("  tbe-7k2m ")).toBe("TBE-7K2M");
  });

  it.each([
    "",
    "TBE-",
    "TBE-7K2",
    "TBE-7K2M9X3P4",
    "ABC-7K2M",
    "TBE7K2M",
    "TBE-0K2M",
    "TBE-OK2M",
    "TBE-1K2M",
    "TBE-IK2M",
    "TBE-7K 2M",
  ])("rejects %j", (input) => {
    expect(normalizeReferralCode(input)).toBeNull();
  });

  it("rejects non-strings", () => {
    expect(normalizeReferralCode(undefined)).toBeNull();
    expect(normalizeReferralCode(["TBE-7K2M"])).toBeNull();
  });
});

describe("normalizeReferralEmail", () => {
  it("lowercases and trims so case-different emails match", () => {
    expect(normalizeReferralEmail("  Aarav@Example.COM ")).toBe(
      "aarav@example.com",
    );
  });
});

describe("maskRefereeName", () => {
  it.each([
    ["Aarav", "Aarav"],
    ["Aarav Kumar", "Aarav K."],
    ["  aarav   kumar   singh ", "aarav S."],
    ["", "Learner"],
    ["   ", "Learner"],
    [null, "Learner"],
    [undefined, "Learner"],
  ])("masks %j as %j", (input, expected) => {
    expect(maskRefereeName(input)).toBe(expected);
  });

  it("never includes anything past the last initial", () => {
    expect(maskRefereeName("Aarav aarav@example.com")).toBe("Aarav A.");
  });
});

describe("buildReferralShareUrl", () => {
  it("adds ?ref= to the platform origin", () => {
    expect(
      buildReferralShareUrl("TBE-7K2M", "https://theboringeducation.com"),
    ).toBe("https://theboringeducation.com/?ref=TBE-7K2M");
  });

  it("keeps a trailing slash and existing params clean", () => {
    expect(buildReferralShareUrl("TBE-7K2M", "http://localhost:3000/")).toBe(
      "http://localhost:3000/?ref=TBE-7K2M",
    );
    expect(buildReferralShareUrl("TBE-7K2M", "https://x.com/learn?utm=a")).toBe(
      "https://x.com/learn?utm=a&ref=TBE-7K2M",
    );
  });
});

describe("generateReferralCode", () => {
  it("always produces a valid TBE-XXXX code", () => {
    for (let i = 0; i < 500; i += 1) {
      const code = generateReferralCode();
      expect(code).toMatch(REFERRAL_CODE_REGEX);
      expect(code).toHaveLength(8);
      expect(normalizeReferralCode(code)).toBe(code);
    }
  });

  it("is random, not derived from any learner input", () => {
    const codes = new Set(
      Array.from({ length: 200 }, () => generateReferralCode()),
    );
    expect(codes.size).toBeGreaterThan(190);
  });
});
