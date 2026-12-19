import type { SiteSettingKey, SiteSettings } from "@tbe/types";

/** A Site Setting nobody has set keeps today's behaviour, so releases ship dark. */
export const SITE_SETTING_DEFAULTS: Readonly<SiteSettings> = {
  siteSearch: false,
  pricingSurface: true,
  completionEmails: false,
  dailyNudges: false,
  communityInvites: false,
};

export const SITE_SETTING_KEYS = Object.keys(
  SITE_SETTING_DEFAULTS,
) as SiteSettingKey[];

export const SITE_SETTING_DETAILS: Readonly<
  Record<SiteSettingKey, { label: string; description: string }>
> = {
  siteSearch: {
    label: "Site Search",
    description:
      "Shows the search bar and the ⌘K / Ctrl+K search palette on every learner-facing TBE app.",
  },
  pricingSurface: {
    label: "Pricing Surface",
    description:
      "Shows the Pricing nav links, the /pricing pages and the “View plans” buttons. When off, learners still buy through checkout.",
  },
  completionEmails: {
    label: "Completion Emails",
    description:
      "Emails learners the moment they finish a course or interview sheet.",
  },
  dailyNudges: {
    label: "Daily Nudges",
    description:
      "Sends the 19:00 IST nudge to recently active learners who haven't learned yet today.",
  },
  communityInvites: {
    label: "Community Invites",
    description:
      "Sends the Sunday 11:00 IST invite to the TBE WhatsApp community, at most 4 per learner.",
  },
};

export const isSiteSettingKey = (value: unknown): value is SiteSettingKey =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(SITE_SETTING_DEFAULTS, value);

/** Coerces an untrusted payload into a complete settings object, defaulting anything missing or malformed. */
export const toSiteSettings = (raw: unknown): SiteSettings => {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  return SITE_SETTING_KEYS.reduce<SiteSettings>(
    (settings, key) => {
      const value = source[key];
      settings[key] =
        typeof value === "boolean" ? value : SITE_SETTING_DEFAULTS[key];
      return settings;
    },
    { ...SITE_SETTING_DEFAULTS },
  );
};
