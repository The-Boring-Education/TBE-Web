import { SITE_SETTING_DEFAULTS, SITE_SETTING_KEYS } from "@tbe/constants";
import type {
  SiteSettingActor,
  SiteSettingKey,
  SiteSettingRecord,
} from "@tbe/types";

import type { SiteSettingModel } from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import SiteSetting from "../models/SiteSetting";

type SiteSettingQueryResult<T> = { data?: T; error?: string };

const toSiteSettingRecord = (
  key: SiteSettingKey,
  doc?: Pick<SiteSettingModel, "value" | "updatedBy" | "updatedAt"> | null,
): SiteSettingRecord =>
  doc
    ? {
        key,
        value: doc.value,
        isDefault: false,
        updatedBy: { id: doc.updatedBy.id, email: doc.updatedBy.email },
        updatedAt: new Date(doc.updatedAt).toISOString(),
      }
    : { key, value: SITE_SETTING_DEFAULTS[key], isDefault: true };

/** Every known Site Setting with its effective value, falling back to the safe defaults. */
export const getSiteSettingRecordsFromDB = async (): Promise<
  SiteSettingQueryResult<SiteSettingRecord[]>
> => {
  try {
    const docs = await SiteSetting.find({ key: { $in: SITE_SETTING_KEYS } })
      .select({ key: 1, value: 1, updatedBy: 1, updatedAt: 1 })
      .lean();
    const docsByKey = new Map(docs.map((doc) => [doc.key, doc]));

    return {
      data: SITE_SETTING_KEYS.map((key) =>
        toSiteSettingRecord(key, docsByKey.get(key)),
      ),
    };
  } catch (error) {
    logger.error("DB: getSiteSettingRecordsFromDB failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to load site settings" };
  }
};

/** One Site Setting's effective value, read fresh so an admin toggle applies without a redeploy. */
export const getSiteSettingValueFromDB = async (
  key: SiteSettingKey,
): Promise<SiteSettingQueryResult<boolean>> => {
  try {
    const doc = await SiteSetting.findOne({ key: { $eq: key } })
      .select({ value: 1 })
      .lean();
    return { data: doc ? doc.value : SITE_SETTING_DEFAULTS[key] };
  } catch (error) {
    logger.error("DB: getSiteSettingValueFromDB failed", {
      key,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to load site setting" };
  }
};

export const updateSiteSettingInDB = async ({
  key,
  value,
  actor,
}: {
  key: SiteSettingKey;
  value: boolean;
  actor: SiteSettingActor;
}): Promise<SiteSettingQueryResult<SiteSettingRecord>> => {
  try {
    const doc = await SiteSetting.findOneAndUpdate(
      { key: { $eq: key } },
      { $set: { value, updatedBy: { id: actor.id, email: actor.email } } },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    return { data: toSiteSettingRecord(key, doc) };
  } catch (error) {
    logger.error("DB: updateSiteSettingInDB failed", {
      key,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "Failed to update site setting" };
  }
};
