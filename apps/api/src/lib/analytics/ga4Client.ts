import { BetaAnalyticsDataClient, v1alpha } from "@google-analytics/data";
import {
  ANALYTICS_EVENTS,
  type AnalyticsFunnelId,
  getFunnel,
} from "@tbe/analytics";

import {
  type Ga4Config,
  type Ga4DateRange,
  getGa4Config,
  periodToGa4DateRange,
} from "./ga4Config";
import {
  buildFunnelReportRequest,
  type FunnelAnalyticsData,
  type FunnelBreakdown,
  transformFunnelReport,
} from "./ga4Funnels";
import {
  type ActivationAnalyticsData,
  type MauAnalyticsData,
  type RetentionAnalyticsData,
  transformActivationReport,
  transformMauReport,
  transformRetentionReport,
} from "./ga4Transforms";

/** Events the activation report compares (signup → activated within the period). */
const ACTIVATION_EVENTS = [
  ANALYTICS_EVENTS.SIGN_UP,
  ANALYTICS_EVENTS.USER_ACTIVATED,
];

let cachedClient: BetaAnalyticsDataClient | null = null;
let cachedConfigKey: string | null = null;
let cachedAlphaClient: v1alpha.AlphaAnalyticsDataClient | null = null;
let cachedAlphaConfigKey: string | null = null;

const getClient = (config: Ga4Config): BetaAnalyticsDataClient => {
  const key = config.propertyId;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }
  cachedClient = new BetaAnalyticsDataClient({
    credentials: config.credentials,
  });
  cachedConfigKey = key;
  return cachedClient;
};

/** Funnel reports are only available on the v1alpha Data API. */
const getAlphaClient = (
  config: Ga4Config,
): v1alpha.AlphaAnalyticsDataClient => {
  if (cachedAlphaClient && cachedAlphaConfigKey === config.propertyId) {
    return cachedAlphaClient;
  }
  cachedAlphaClient = new v1alpha.AlphaAnalyticsDataClient({
    credentials: config.credentials,
  });
  cachedAlphaConfigKey = config.propertyId;
  return cachedAlphaClient;
};

const propertyPath = (propertyId: string): string => `properties/${propertyId}`;

export class Ga4NotConfiguredError extends Error {
  constructor() {
    super("GA4 analytics is not configured");
    this.name = "Ga4NotConfiguredError";
  }
}

export const fetchMauAnalytics = async (
  period = "30d",
): Promise<MauAnalyticsData> => {
  const config = getGa4Config();
  if (!config) throw new Ga4NotConfiguredError();

  const client = getClient(config);
  const dateRange = periodToGa4DateRange(period);

  const [dailyResponse] = await client.runReport({
    property: propertyPath(config.propertyId),
    dateRanges: [dateRange],
    dimensions: [{ name: "date" }],
    metrics: [{ name: "activeUsers" }],
    orderBys: [{ dimension: { dimensionName: "date" } }],
  });

  const [mauResponse] = await client.runReport({
    property: propertyPath(config.propertyId),
    dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
    metrics: [{ name: "active28DayUsers" }],
  });

  return transformMauReport(dailyResponse, mauResponse, period);
};

export const fetchActivationAnalytics = async (
  period = "30d",
): Promise<ActivationAnalyticsData> => {
  const config = getGa4Config();
  if (!config) throw new Ga4NotConfiguredError();

  const client = getClient(config);
  const dateRange = periodToGa4DateRange(period);

  const [response] = await client.runReport({
    property: propertyPath(config.propertyId),
    dateRanges: [dateRange],
    dimensions: [{ name: "eventName" }, { name: "date" }],
    metrics: [{ name: "totalUsers" }],
    dimensionFilter: {
      filter: {
        fieldName: "eventName",
        inListFilter: {
          values: ACTIVATION_EVENTS,
        },
      },
    },
    orderBys: [{ dimension: { dimensionName: "date" } }],
  });

  return transformActivationReport(response, period);
};

export const fetchRetentionAnalytics = async (
  period = "30d",
): Promise<RetentionAnalyticsData> => {
  const config = getGa4Config();
  if (!config) throw new Ga4NotConfiguredError();

  const client = getClient(config);
  const dateRange = periodToGa4DateRange(period);

  const [response] = await client.runReport({
    property: propertyPath(config.propertyId),
    dateRanges: [dateRange],
    dimensions: [{ name: "cohort" }, { name: "cohortNthDay" }],
    metrics: [{ name: "cohortActiveUsers" }],
    cohortSpec: {
      cohorts: [
        {
          name: "all_users",
          dimension: "firstSessionDate",
          dateRange,
        },
      ],
      cohortsRange: {
        endOffset: 30,
        granularity: "DAILY",
      },
    },
  });

  return transformRetentionReport(response, period);
};

export const fetchFunnelAnalytics = async (
  funnelId: AnalyticsFunnelId,
  period = "30d",
  breakdown?: FunnelBreakdown,
): Promise<FunnelAnalyticsData> => {
  const config = getGa4Config();
  if (!config) throw new Ga4NotConfiguredError();

  const funnel = getFunnel(funnelId);
  const [response] = await getAlphaClient(config).runFunnelReport(
    buildFunnelReportRequest(
      config.propertyId,
      funnel,
      periodToGa4DateRange(period),
      breakdown,
    ),
  );

  return transformFunnelReport(response, funnelId, funnel, period, breakdown);
};

export type { Ga4DateRange };
