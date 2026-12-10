import { SITE_SETTING_KEYS } from "@tbe/constants";
import type { SiteSettingKey, SiteSettingUpdateRequest } from "@tbe/types";
import { z } from "zod";

export const siteSettingUpdateSchema: z.ZodType<SiteSettingUpdateRequest> = z
  .object({
    key: z.enum(SITE_SETTING_KEYS as [SiteSettingKey, ...SiteSettingKey[]]),
    value: z.boolean(),
  })
  .strict();

export const siteSettingValidationMessage = (error: z.ZodError): string =>
  error.issues[0]?.message || "Invalid site setting";
