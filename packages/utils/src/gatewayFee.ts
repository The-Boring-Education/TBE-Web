import { COURSE_GATEWAY_FEE } from "@tbe/constants";

/** Gateway fee (incl. GST) in rupees, rounded to paise. 0 for a free order. */
export const calculateGatewayFee = (amount: number): number => {
  if (!amount || amount <= 0) return 0;
  const { percent, gstPercent } = COURSE_GATEWAY_FEE;
  return (
    Math.round(((amount * percent) / 100) * (1 + gstPercent / 100) * 100) / 100
  );
};
