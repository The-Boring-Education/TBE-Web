import { type Model, model, models, Schema } from "mongoose";

import {
  DATABASE_MODELS,
  LEARNER_EMAIL_DELIVERY_STATUSES,
  LEARNER_EMAIL_FAILURE_REASONS,
  LEARNER_EMAIL_KINDS,
} from "@/lib/constants";
import type { LearnerEmailDeliveryModel } from "@/lib/interfaces";

/** Delivery Ledger: one row per Learner Email occasion, claimed before the email is sent (ADR 0004). */
const LearnerEmailDeliverySchema = new Schema<LearnerEmailDeliveryModel>(
  {
    key: { type: String, required: true },
    kind: { type: String, enum: LEARNER_EMAIL_KINDS, required: true },
    userId: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: true,
    },
    status: {
      type: String,
      enum: LEARNER_EMAIL_DELIVERY_STATUSES,
      required: true,
    },
    attempts: { type: Number, required: true, default: 1 },
    context: { type: Schema.Types.Mixed, required: true },
    scheduledDay: { type: String },
    failure: {
      type: new Schema(
        {
          reason: {
            type: String,
            enum: LEARNER_EMAIL_FAILURE_REASONS,
            required: true,
          },
          message: { type: String, default: "" },
        },
        { _id: false },
      ),
    },
    sentAt: { type: Date },
    expiresAt: { type: Date },
  },
  { timestamps: true, minimize: false },
);

LearnerEmailDeliverySchema.index({ key: 1 }, { unique: true });
LearnerEmailDeliverySchema.index({ status: 1, kind: 1, createdAt: 1 });
LearnerEmailDeliverySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// At most one Scheduled Email per learner per IST day.
LearnerEmailDeliverySchema.index(
  { userId: 1, scheduledDay: 1 },
  {
    unique: true,
    partialFilterExpression: { scheduledDay: { $exists: true } },
  },
);

const LearnerEmailDelivery: Model<LearnerEmailDeliveryModel> =
  (models[
    DATABASE_MODELS.LEARNER_EMAIL_DELIVERY
  ] as Model<LearnerEmailDeliveryModel>) ||
  model<LearnerEmailDeliveryModel>(
    DATABASE_MODELS.LEARNER_EMAIL_DELIVERY,
    LearnerEmailDeliverySchema,
  );

export default LearnerEmailDelivery;
