import { SUCCESS_STORY_STATUSES } from "@tbe/constants";
import { type Model, model, models, Schema } from "mongoose";

import { DATABASE_MODELS } from "@/lib/constants";
import type { SuccessStoryModel } from "@/lib/interfaces";

const SuccessStorySchema = new Schema<SuccessStoryModel>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: DATABASE_MODELS.USER,
      required: true,
    },
    // Name, email and photo are copied from the learner's account when they submit.
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    photoUrl: { type: String, trim: true, default: null },
    title: { type: String, required: true, trim: true },
    story: { type: String, required: true, trim: true },
    link: { type: String, trim: true, default: null },
    status: {
      type: String,
      enum: SUCCESS_STORY_STATUSES,
      required: true,
      default: "pending",
    },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// The Hall of Fame (newest approval first) and the admin review lists.
SuccessStorySchema.index({ status: 1, reviewedAt: -1 });
SuccessStorySchema.index({ status: 1, createdAt: -1 });
// How many stories a learner has waiting for review.
SuccessStorySchema.index({ userId: 1, status: 1 });

const SuccessStory: Model<SuccessStoryModel> =
  (models[DATABASE_MODELS.SUCCESS_STORY] as Model<SuccessStoryModel>) ||
  model<SuccessStoryModel>(DATABASE_MODELS.SUCCESS_STORY, SuccessStorySchema);

export default SuccessStory;
