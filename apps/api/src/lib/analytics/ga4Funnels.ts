import type { protos } from "@google-analytics/data";
import type { AnalyticsFunnelId, FunnelDefinition } from "@tbe/analytics";

type FunnelReportResponse =
  protos.google.analytics.data.v1alpha.IRunFunnelReportResponse;

/** Event-scoped custom dimensions a funnel can be split by (register in GA4 first). */
export const FUNNEL_BREAKDOWNS = ["app_id", "source"] as const;
export type FunnelBreakdown = (typeof FUNNEL_BREAKDOWNS)[number];

export const isFunnelBreakdown = (value: unknown): value is FunnelBreakdown =>
  typeof value === "string" &&
  (FUNNEL_BREAKDOWNS as readonly string[]).includes(value);

export interface FunnelStepResult {
  step: number;
  label: string;
  event: string;
  users: number;
  /** % of this step's users who reached the next step. */
  completionRate: number;
  abandonments: number;
  abandonmentRate: number;
}

export interface FunnelSegment {
  value: string;
  steps: FunnelStepResult[];
  conversionRate: number;
}

export interface FunnelAnalyticsData {
  funnel: AnalyticsFunnelId;
  name: string;
  isOpen: boolean;
  period: string;
  steps: FunnelStepResult[];
  /** % of step-1 users who reached the last step. */
  conversionRate: number;
  breakdown?: { dimension: FunnelBreakdown; segments: FunnelSegment[] };
}

/** Marker GA4 uses for the all-segments total row of a broken-down funnel. */
const TOTAL_ROW = "RESERVED_TOTAL";

const toPercent = (fraction: number): number =>
  Math.round(fraction * 1000) / 10;

const conversionOf = (steps: FunnelStepResult[]): number => {
  const first = steps[0]?.users ?? 0;
  const last = steps[steps.length - 1]?.users ?? 0;
  return first > 0 ? toPercent(last / first) : 0;
};

/** GA4 names steps "1. <label>"; we sent the labels, so map back by position. */
const parseStepIndex = (stepName: string): number | null => {
  const match = /^(\d+)\./.exec(stepName);
  return match ? Number(match[1]) - 1 : null;
};

export const buildFunnelReportRequest = (
  propertyId: string,
  funnel: FunnelDefinition,
  dateRange: { startDate: string; endDate: string },
  breakdown?: FunnelBreakdown,
): protos.google.analytics.data.v1alpha.IRunFunnelReportRequest => ({
  property: `properties/${propertyId}`,
  dateRanges: [dateRange],
  funnel: {
    isOpenFunnel: funnel.isOpen ?? false,
    steps: funnel.steps.map((step) => ({
      name: step.label,
      filterExpression: { funnelEventFilter: { eventName: step.event } },
    })),
  },
  ...(breakdown
    ? {
        funnelBreakdown: {
          breakdownDimension: { name: `customEvent:${breakdown}` },
          limit: 10,
        },
      }
    : {}),
});

export const transformFunnelReport = (
  response: FunnelReportResponse,
  funnelId: AnalyticsFunnelId,
  funnel: FunnelDefinition,
  period: string,
  breakdown?: FunnelBreakdown,
): FunnelAnalyticsData => {
  const table = response.funnelTable;
  const metricIndex = (name: string): number =>
    (table?.metricHeaders ?? []).findIndex((header) => header.name === name);
  const indexes = {
    users: metricIndex("activeUsers"),
    completionRate: metricIndex("funnelStepCompletionRate"),
    abandonments: metricIndex("funnelStepAbandonments"),
    abandonmentRate: metricIndex("funnelStepAbandonmentRate"),
  };

  const emptySteps = (): FunnelStepResult[] =>
    funnel.steps.map((step, index) => ({
      step: index + 1,
      label: step.label,
      event: step.event,
      users: 0,
      completionRate: 0,
      abandonments: 0,
      abandonmentRate: 0,
    }));

  const totals = emptySteps();
  const segments = new Map<string, FunnelStepResult[]>();

  for (const row of table?.rows ?? []) {
    const stepIndex = parseStepIndex(row.dimensionValues?.[0]?.value ?? "");
    if (stepIndex === null || stepIndex >= funnel.steps.length) continue;

    const segmentValue = breakdown
      ? (row.dimensionValues?.[1]?.value ?? TOTAL_ROW)
      : TOTAL_ROW;
    let target = totals;
    if (segmentValue !== TOTAL_ROW) {
      target = segments.get(segmentValue) ?? emptySteps();
      segments.set(segmentValue, target);
    }

    const entry = target[stepIndex];
    if (!entry) continue;
    const metric = (index: number): number =>
      index < 0 ? 0 : Number(row.metricValues?.[index]?.value ?? 0);
    entry.users = metric(indexes.users);
    entry.completionRate = toPercent(metric(indexes.completionRate));
    entry.abandonments = metric(indexes.abandonments);
    entry.abandonmentRate = toPercent(metric(indexes.abandonmentRate));
  }

  return {
    funnel: funnelId,
    name: funnel.name,
    isOpen: funnel.isOpen ?? false,
    period,
    steps: totals,
    conversionRate: conversionOf(totals),
    ...(breakdown
      ? {
          breakdown: {
            dimension: breakdown,
            segments: Array.from(segments.entries())
              .map(([value, steps]) => ({
                value,
                steps,
                conversionRate: conversionOf(steps),
              }))
              .sort(
                (a, b) => (b.steps[0]?.users ?? 0) - (a.steps[0]?.users ?? 0),
              ),
          },
        }
      : {}),
  };
};
