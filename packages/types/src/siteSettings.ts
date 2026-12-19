/**
 * Site Settings — admin-controlled, per-environment switches that change what
 * every learner sees without a release (see CONTEXT.md → Site Setting).
 */
export type SiteSettingKey =
  | "siteSearch"
  | "pricingSurface"
  | "completionEmails"
  | "dailyNudges"
  | "communityInvites";

export type SiteSettings = Record<SiteSettingKey, boolean>;

export interface SiteSettingActor {
  id: string;
  email: string;
}

/** Admin view of one Site Setting: its effective value and who last changed it. */
export interface SiteSettingRecord {
  key: SiteSettingKey;
  value: boolean;
  /** True when nobody has set it yet, so the safe default applies. */
  isDefault: boolean;
  updatedBy?: SiteSettingActor;
  updatedAt?: string;
}

export interface SiteSettingUpdateRequest {
  key: SiteSettingKey;
  value: boolean;
}
