/**
 * Every place an analytics event can originate from. Sent as the `app_id`
 * param on every event (register it as an event-scoped custom dimension in GA4).
 */
export const ANALYTICS_APP_IDS = [
  "platform",
  "prep-yatra",
  "dsayatra",
  "oncampus",
  "resume-yatra",
  "techyatra",
  "resources",
  "onboarding",
  "contributor",
  /** Server-side events (Measurement Protocol) sent by apps/api. */
  "api",
] as const;

export type AnalyticsAppId = (typeof ANALYTICS_APP_IDS)[number];

export const isAnalyticsAppId = (value: unknown): value is AnalyticsAppId =>
  typeof value === "string" &&
  (ANALYTICS_APP_IDS as readonly string[]).includes(value);
