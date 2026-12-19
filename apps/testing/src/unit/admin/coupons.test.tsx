import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import CouponsPage from "../../../../admin/src/pages/CouponsPage";

vi.mock("@/lib/utils", () => ({ cn: (...args: string[]) => args.join(" ") }));
vi.mock("@/api/productsApi", () => ({
  useFlatProducts: () => ({ data: [] }),
  getProductsByIds: () => [],
}));
vi.mock("@/api/couponsApi", () => ({
  useCoupons: () => ({
    data: [
      {
        _id: "1",
        code: "SAVE",
        discountPercentage: 20,
        expiryDate: "2099-01-01",
      },
      {
        _id: "2",
        code: "FLAT",
        discountType: "FLAT",
        discountAmount: 100,
        expiryDate: "2099-01-01",
      },
    ],
  }),
  useCreateCoupon: () => ({}),
  useUpdateCoupon: () => ({}),
  useDeleteCoupon: () => ({}),
}));

describe("Admin coupons", () => {
  it("shows both discounts and switches the required field", () => {
    render(<CouponsPage />);
    expect(screen.getByText("20%")).toBeVisible();
    expect(screen.getByText("₹100 off")).toBeVisible();
    fireEvent.click(screen.getByText("Create New Coupon"));
    expect(screen.getByLabelText("Discount Percentage")).toBeRequired();
    fireEvent.click(screen.getByText("Flat ₹"));
    expect(screen.queryByLabelText("Discount Percentage")).toBeNull();
    const input = screen.getByLabelText("Discount Amount (₹)");
    expect(input).toBeRequired();
    expect(screen.getByText("Create Coupon")).toBeDisabled();
    fireEvent.change(input, { target: { value: "100" } });
    expect(screen.getByText("Create Coupon")).toBeEnabled();
  });
});
