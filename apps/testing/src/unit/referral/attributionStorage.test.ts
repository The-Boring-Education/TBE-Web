import { unifiedTransformPayload } from "@tbe/config";
import {
  REFERRAL_ATTRIBUTION_STORAGE_KEY,
  REFERRAL_ATTRIBUTION_TTL_DAYS,
} from "@tbe/constants";
import {
  clearReferralAttribution,
  getStoredReferralCode,
  saveReferralAttribution,
} from "@tbe/utils/referral";
import { beforeEach, describe, expect, it } from "vitest";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("referral attribution storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = "tbe_ref=; Max-Age=0; Path=/";
  });

  it("stores normalized uppercase code with a 30-day expiresAt", () => {
    const now = new Date("2026-12-01T10:00:00Z").getTime();
    const saved = saveReferralAttribution("  tbe-7k2m ", now);

    expect(saved).toEqual({
      code: "TBE-7K2M",
      capturedAt: now,
      expiresAt: now + REFERRAL_ATTRIBUTION_TTL_DAYS * DAY_MS,
    });
    expect(
      JSON.parse(
        window.localStorage.getItem(REFERRAL_ATTRIBUTION_STORAGE_KEY) || "{}",
      ),
    ).toEqual(saved);
    expect(document.cookie).toContain("tbe_ref=TBE-7K2M");
    expect(getStoredReferralCode(now + 1000)).toBe("TBE-7K2M");
  });

  it("rejects malformed codes when saving", () => {
    expect(saveReferralAttribution("BAD-CODE")).toBeNull();
    expect(saveReferralAttribution("TBE-0000")).toBeNull();
    expect(
      window.localStorage.getItem(REFERRAL_ATTRIBUTION_STORAGE_KEY),
    ).toBeNull();
  });

  it("returns null and clears storage once expired after 30 days", () => {
    const capturedAt = new Date("2026-12-01T10:00:00Z").getTime();
    saveReferralAttribution("TBE-7K2M", capturedAt);

    const exactExpiry = capturedAt + REFERRAL_ATTRIBUTION_TTL_DAYS * DAY_MS;
    expect(getStoredReferralCode(exactExpiry)).toBe("TBE-7K2M");

    expect(getStoredReferralCode(exactExpiry + 1)).toBeNull();
    expect(
      window.localStorage.getItem(REFERRAL_ATTRIBUTION_STORAGE_KEY),
    ).toBeNull();
  });

  it("falls back to cookie when localStorage entry is absent and clears on demand", () => {
    document.cookie = "tbe_ref=TBE-9X4P; Path=/";
    expect(getStoredReferralCode()).toBe("TBE-9X4P");

    clearReferralAttribution();
    expect(getStoredReferralCode()).toBeNull();
  });

  it("cleans up corrupted storage JSON", () => {
    window.localStorage.setItem(REFERRAL_ATTRIBUTION_STORAGE_KEY, "{bad-json");
    expect(getStoredReferralCode()).toBeNull();
    expect(
      window.localStorage.getItem(REFERRAL_ATTRIBUTION_STORAGE_KEY),
    ).toBeNull();
  });
});

describe("unifiedTransformPayload referralCode forwarding", () => {
  it("forwards trimmed referralCode when present and omits when blank", () => {
    const withRef = unifiedTransformPayload(
      { name: "Riya", userName: "riya", referralCode: " TBE-7K2M " },
      "u1",
      "webapp",
    );
    expect(withRef.referralCode).toBe("TBE-7K2M");

    const blankRef = unifiedTransformPayload(
      { name: "Riya", userName: "riya", referralCode: "   " },
      "u1",
      "webapp",
    );
    expect("referralCode" in blankRef).toBe(false);
  });
});
