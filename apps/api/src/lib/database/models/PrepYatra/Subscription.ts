import { type Model, model, models, Schema } from "mongoose";

import {
  DATABASE_MODELS,
  SUBSCRIPTION_FEATURES,
  SUBSCRIPTION_TYPES,
} from "@/lib/constants";
import { ACCESS_RECORD_SOURCES, PRODUCT_TYPE } from "@/lib/constants/database";
import type { PrepYatraSubscriptionModel } from "@/lib/interfaces";

const SubscriptionSchema = new Schema<PrepYatraSubscriptionModel>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: [true, "User ID is required"],
      index: true,
    },
    type: {
      type: String,
      enum: SUBSCRIPTION_TYPES,
      required: [true, "Subscription type is required"],
    },
    productType: {
      type: String,
      enum: PRODUCT_TYPE,
    },
    /** Payment order that bought this period; one subscription row per paid order. */
    orderId: {
      type: String,
    },
    planKey: {
      type: String,
    },
    source: {
      type: String,
      enum: ACCESS_RECORD_SOURCES,
    },
    /** End date this record had before it was grandfathered to Lifetime Access. */
    grandfatheredFromExpiry: {
      type: Date,
    },
    /** Email of the admin who granted this record (source ADMIN_GRANT). */
    grantedBy: {
      type: String,
    },
    /** Why an admin granted this record. */
    note: {
      type: String,
    },
    revokedAt: {
      type: Date,
    },
    /** Email of the admin who revoked this record. */
    revokedBy: {
      type: String,
    },
    revokeNote: {
      type: String,
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
    },
    duration: {
      type: Number,
      required: [true, "Duration in months is required"],
    },
    startDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: [true, "Expiry date is required"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    features: {
      type: [String],
      enum: SUBSCRIPTION_FEATURES,
      default: [],
    },
  },
  {
    timestamps: true,
    _id: true,
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.id;
        return ret;
      },
    },
  },
);

// Index for efficient queries
SubscriptionSchema.index({ userId: 1, isActive: 1 });
SubscriptionSchema.index({ expiryDate: 1 });
SubscriptionSchema.index({ orderId: 1 }, { unique: true, sparse: true });

const Subscription: Model<PrepYatraSubscriptionModel> =
  models?.[DATABASE_MODELS.SUBSCRIPTIONS] ||
  model<PrepYatraSubscriptionModel>(
    DATABASE_MODELS.SUBSCRIPTIONS,
    SubscriptionSchema,
  );

export default Subscription;
