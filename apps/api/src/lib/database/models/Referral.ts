import { REFERRAL_STATUSES } from "@tbe/constants";
import { type Model, model, models, Schema } from "mongoose";

import { DATABASE_MODELS } from "@/lib/constants";
import type { ReferralModel } from "@/lib/interfaces";

/** Referral relationship & milestone ledger (one referee belongs to at most one referrer). */
const ReferralSchema = new Schema<ReferralModel>(
  {
    referrerId: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: true,
    },
    refereeId: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: true,
    },
    referralCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: REFERRAL_STATUSES,
      default: "JOINED",
      required: true,
    },
    app: {
      type: String,
      default: "platform",
      required: true,
    },
    joinedAt: {
      type: Date,
      required: true,
    },
    successfulAt: {
      type: Date,
    },
    rewardPoints: {
      type: Number,
      default: 0,
      required: true,
    },
    rewardedAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

ReferralSchema.index({ refereeId: 1 }, { unique: true });
ReferralSchema.index({ referrerId: 1, status: 1, joinedAt: -1 });
ReferralSchema.index({ joinedAt: -1 });

const Referral: Model<ReferralModel> =
  (models[DATABASE_MODELS.REFERRAL] as Model<ReferralModel>) ||
  model<ReferralModel>(DATABASE_MODELS.REFERRAL, ReferralSchema);

export default Referral;
