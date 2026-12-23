import { calculateGatewayFee } from "@tbe/utils";
import { describe, expect, it } from "vitest";

describe("calculateGatewayFee", () => {
  it("charges 2% plus 18% GST on it, rounded to paise", () => {
    expect(calculateGatewayFee(10)).toBe(0.24);
    expect(calculateGatewayFee(499)).toBe(11.78);
  });

  it("charges nothing on a free order", () => {
    expect(calculateGatewayFee(0)).toBe(0);
  });
});
