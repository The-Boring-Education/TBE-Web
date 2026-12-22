import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";

const { default: CouponsPage } = await vi.importActual<{
  default: ComponentType;
}>("@admin/pages/CouponsPage");

vi.mock("@/lib/utils", () => ({ cn: (...args: string[]) => args.join(" ") }));
vi.mock("@/api/productsApi", () => ({
  useFlatProducts: () => ({ data: [] }),
  getProductsByIds: () => [],
}));
vi.mock("@/api/couponsApi", () => ({
  useMaximumCouponPrice: () => ({ data: 499 }),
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
  it.each(["PERCENT", "FLAT"])(
    "requires exact FREE confirmation for an all-products %s discount",
    (type) => {
      render(<CouponsPage />);
      fireEvent.click(screen.getByText("Create New Coupon"));
      if (type === "FLAT") fireEvent.click(screen.getByText("Flat ₹"));
      const discount = screen.getByLabelText(/Discount (Amount|Percentage)/);
      fireEvent.change(discount, {
        target: { value: type === "FLAT" ? "498" : "99" },
      });
      const save = screen.getByText("Create Coupon");
      expect(save).toBeEnabled();
      fireEvent.change(discount, {
        target: { value: type === "FLAT" ? "499" : "100" },
      });
      expect(save).toBeDisabled();
      const confirmation = screen.getByLabelText("Type FREE to confirm");
      fireEvent.change(confirmation, { target: { value: "free" } });
      expect(save).toBeDisabled();
      fireEvent.change(confirmation, { target: { value: "FREE" } });
      expect(save).toBeEnabled();
    },
  );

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
