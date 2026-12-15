import { SITE_SETTING_KEYS } from "@tbe/constants";
import { type Model, model, models, Schema } from "mongoose";

import { DATABASE_MODELS } from "@/lib/constants";
import type { SiteSettingModel } from "@/lib/interfaces";

const SiteSettingActorSchema = new Schema(
  {
    id: { type: String, required: true },
    email: { type: String, required: true },
  },
  { _id: false },
);

/** One document per Site Setting key; keys without a document use SITE_SETTING_DEFAULTS. */
const SiteSettingSchema = new Schema<SiteSettingModel>(
  {
    key: {
      type: String,
      enum: SITE_SETTING_KEYS,
      required: true,
      unique: true,
    },
    value: { type: Boolean, required: true },
    updatedBy: { type: SiteSettingActorSchema, required: true },
  },
  { timestamps: true },
);

const SiteSetting: Model<SiteSettingModel> =
  (models[DATABASE_MODELS.SITE_SETTING] as Model<SiteSettingModel>) ||
  model<SiteSettingModel>(DATABASE_MODELS.SITE_SETTING, SiteSettingSchema);

export default SiteSetting;
