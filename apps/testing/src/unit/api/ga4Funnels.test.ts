import {
  buildFunnelReportRequest,
  transformFunnelReport,
} from "@api/lib/analytics/ga4Funnels";
import { ANALYTICS_FUNNELS } from "@tbe/analytics";
import { describe, expect, it } from "vitest";

const funnel = ANALYTICS_FUNNELS.checkout;

const row = (
  dims: string[],
  users: number,
  completion: number,
  abandons: number,
  abandonRate: number,
) => ({
  dimensionValues: dims.map((value) => ({ value })),
  metricValues: [users, completion, abandons, abandonRate].map((v) => ({
    value: String(v),
  })),
});

const metricHeaders = [
  { name: "activeUsers" },
  { name: "funnelStepCompletionRate" },
  { name: "funnelStepAbandonments" },
  { name: "funnelStepAbandonmentRate" },
];

describe("ga4Funnels", () => {
  it("builds a closed GA4 funnel from the registry, optionally broken down by a custom dimension", () => {
    const request = buildFunnelReportRequest(
      "123",
      funnel,
      { startDate: "30daysAgo", endDate: "today" },
      "app_id",
    );

    expect(request.property).toBe("properties/123");
    expect(request.funnel?.isOpenFunnel).toBe(false);
    expect(request.funnel?.steps).toEqual([
      {
        name: "Viewed checkout",
        filterExpression: {
          funnelEventFilter: { eventName: "begin_checkout" },
        },
      },
      {
        name: "Started payment",
        filterExpression: {
          funnelEventFilter: { eventName: "add_payment_info" },
        },
      },
      {
        name: "Paid",
        filterExpression: { funnelEventFilter: { eventName: "purchase" } },
      },
    ]);
    expect(request.funnelBreakdown?.breakdownDimension?.name).toBe(
      "customEvent:app_id",
    );
  });

  it("maps GA's numbered steps back to registry steps with percentages and overall conversion", () => {
    const result = transformFunnelReport(
      {
        funnelTable: {
          metricHeaders,
          rows: [
            row(["1. Viewed checkout"], 200, 0.4, 120, 0.6),
            row(["2. Started payment"], 80, 0.75, 20, 0.25),
            row(["3. Paid"], 60, 0, 0, 0),
          ],
        },
      },
      "checkout",
      funnel,
      "30d",
    );

    expect(result.steps.map((s) => [s.event, s.users])).toEqual([
      ["begin_checkout", 200],
      ["add_payment_info", 80],
      ["purchase", 60],
    ]);
    expect(result.steps[0]).toMatchObject({
      completionRate: 40,
      abandonments: 120,
      abandonmentRate: 60,
    });
    expect(result.conversionRate).toBe(30);
    expect(result.breakdown).toBeUndefined();
  });

  it("separates per-segment rows from GA's RESERVED_TOTAL rows", () => {
    const result = transformFunnelReport(
      {
        funnelTable: {
          metricHeaders,
          rows: [
            row(["1. Viewed checkout", "RESERVED_TOTAL"], 100, 0.5, 50, 0.5),
            row(["1. Viewed checkout", "platform"], 70, 0.5, 35, 0.5),
            row(["1. Viewed checkout", "dsayatra"], 30, 0.5, 15, 0.5),
            row(["3. Paid", "RESERVED_TOTAL"], 20, 0, 0, 0),
            row(["3. Paid", "platform"], 14, 0, 0, 0),
            row(["3. Paid", "dsayatra"], 6, 0, 0, 0),
          ],
        },
      },
      "checkout",
      funnel,
      "30d",
      "app_id",
    );

    expect(result.steps[0]?.users).toBe(100);
    expect(result.conversionRate).toBe(20);
    expect(result.breakdown?.dimension).toBe("app_id");
    expect(
      result.breakdown?.segments.map((s) => [s.value, s.conversionRate]),
    ).toEqual([
      ["platform", 20],
      ["dsayatra", 20],
    ]);
  });

  it("returns zeroed steps when GA has no data yet", () => {
    const result = transformFunnelReport({}, "checkout", funnel, "7d");
    expect(result.steps).toHaveLength(3);
    expect(result.steps.every((s) => s.users === 0)).toBe(true);
    expect(result.conversionRate).toBe(0);
  });
});
