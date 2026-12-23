import { type Model, model, models, Schema } from "mongoose";

import {
  DATABASE_MODELS,
  PAYMENT_FULFILLMENT_STATUS,
  PAYMENT_STATUS,
  PRODUCT_TYPE,
} from "@/lib/constants";
import type { PaymentModel } from "@/lib/interfaces";

const PaymentSchema: Schema<PaymentModel> = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: [true, "User ref is required"],
    },
    productId: {
      type: String,
      required: [true, "Product ID is required"],
    },
    productType: {
      type: String,
      enum: PRODUCT_TYPE,
      required: [true, "Product type is required"],
    },
    amount: {
      type: Number,
      required: true,
      min: [0, "Amount cannot be negative"],
    },
    /** Payment gateway charges (incl. GST) included in `amount`. Course orders only. */
    gatewayFee: {
      type: Number,
      min: [0, "Gateway fee cannot be negative"],
    },
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    paymentId: {
      type: String,
    },
    /** Hosted checkout URL; absent for free (100% coupon) orders. */
    paymentLink: {
      type: String,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUS,
      default: "PENDING",
    },
    gateway: {
      type: String,
      default: "CASHFREE",
    },
    appliedCoupon: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.COUPON,
      default: null,
    },
    couponCode: {
      type: String,
      default: null,
    },
    analyticsClientId: {
      type: String,
    },
    analyticsSessionId: {
      type: String,
    },
    /**
     * Set to PENDING by the same atomic update that marks the payment SUCCESS, so
     * enrollment runs once per order and is retried after a failure. Payments that
     * succeeded before this field existed have no value and are never re-fulfilled.
     */
    fulfillmentStatus: {
      type: String,
      enum: PAYMENT_FULFILLMENT_STATUS,
    },
    fulfilledAt: {
      type: Date,
    },
    fulfillmentError: {
      type: String,
    },
    /** Claim held by the process currently fulfilling; expires so a crash cannot block retries. */
    fulfillmentLockedUntil: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

PaymentSchema.index({ user: 1, productId: 1 });
PaymentSchema.index({ status: 1 });
PaymentSchema.index({ createdAt: -1 });
PaymentSchema.index({ paymentId: 1 }, { sparse: true });
PaymentSchema.index({ fulfillmentStatus: 1 }, { sparse: true });

const Payment: Model<PaymentModel> =
  models?.Payment ||
  model<PaymentModel>(DATABASE_MODELS.PAYMENT, PaymentSchema);

export default Payment;
