import {
  ANALYTICS_EVENTS,
  getAnalyticsClientIds,
  identifyUser,
  initAnalytics,
  isAnalyticsFunnelId,
  removeDelegatedListenersForTesting,
  resetAnalyticsClientForTesting,
  resetInitForTesting,
  trackEvent,
  trackPageView,
} from "@tbe/analytics";
import { sendServerEvent } from "@tbe/analytics/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const resetAll = () => {
  resetAnalyticsClientForTesting();
  resetInitForTesting();
  removeDelegatedListenersForTesting();
  delete window.gtag;
  delete window.dataLayer;
  document.head
    .querySelectorAll('script[src*="googletagmanager"]')
    .forEach((el) => el.remove());
};

describe("@tbe/analytics client", () => {
  const gtag = vi.fn();

  beforeEach(() => {
    resetAll();
    gtag.mockReset();
    window.history.replaceState({}, "", "/checkout");
  });

  afterEach(resetAll);

  it("bootstraps gtag with `arguments` entries (gtag.js ignores arrays) and no automatic page_view", () => {
    initAnalytics({ appId: "onboarding", measurementId: "G-ABC" });

    const entries = window.dataLayer ?? [];
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(Array.isArray(entry)).toBe(false);
      expect(Object.prototype.toString.call(entry)).toBe("[object Arguments]");
    }
    const config = entries.find(
      (entry) => (entry as IArguments)[0] === "config",
    ) as IArguments;
    expect(Array.from(config)).toEqual([
      "config",
      "G-ABC",
      { send_page_view: false },
    ]);
  });

  it("does nothing until GA is configured", () => {
    initAnalytics({ appId: "platform", measurementId: "" });
    trackEvent(ANALYTICS_EVENTS.LOGOUT, {});
    expect(window.gtag).toBeUndefined();
  });

  it("attaches origin context and keeps only GA-storable params", () => {
    window.gtag = gtag;
    initAnalytics({ appId: "platform", measurementId: "G-ABC" });

    trackEvent(ANALYTICS_EVENTS.COURSE_ENROLL, {
      course_id: "c1",
      course_name: "x".repeat(150),
      source: "course_hero",
      // Objects used to be sent as `value: {...}` and were silently dropped by GA.
      ...({ value: { userId: "u1" }, empty: null } as object),
    });

    expect(gtag).toHaveBeenLastCalledWith("event", "course_enroll", {
      course_id: "c1",
      course_name: "x".repeat(100),
      source: "course_hero",
      app_id: "platform",
      page_path: "/checkout",
    });
  });

  it("keeps ecommerce items as an array of flat items", () => {
    window.gtag = gtag;
    trackEvent(ANALYTICS_EVENTS.BEGIN_CHECKOUT, {
      currency: "INR",
      value: 499,
      items: [{ item_id: "sheet-1", item_category: "INTERVIEW_SHEET" }],
    });
    expect(gtag.mock.lastCall?.[2]).toMatchObject({
      value: 499,
      items: [{ item_id: "sheet-1", item_category: "INTERVIEW_SHEET" }],
    });
  });

  it("dedupes page views for the same URL and redacts auth secrets from page_location", () => {
    window.gtag = gtag;
    trackPageView("/auth/callback?code=secret-code&next=%2Flearn");
    trackPageView("/auth/callback?code=secret-code&next=%2Flearn");

    const pageViews = gtag.mock.calls.filter(
      ([, name]) => name === "page_view",
    );
    expect(pageViews).toHaveLength(1);
    expect(pageViews[0]?.[2].page_path).toBe("/auth/callback");
    expect(pageViews[0]?.[2].page_location).not.toContain("secret-code");
  });

  it("keeps the full page_location so campaign params past 100 characters reach GA", () => {
    window.gtag = gtag;
    const url =
      "/shiksha/system-design-for-beginners?utm_source=instagram&utm_medium=reel&utm_campaign=december-launch-week";
    trackPageView(url);

    const params = gtag.mock.calls.find(
      ([, name]) => name === "page_view",
    )?.[2];
    expect(params.page_location).toBe(`${window.location.origin}${url}`);
    expect(params.page_location).toContain("utm_campaign=december-launch-week");
  });

  it("sets the GA User-ID with `set`, never `config` (which would send a page_view)", () => {
    window.gtag = gtag;
    identifyUser("user-9");
    expect(gtag).toHaveBeenCalledWith("set", { user_id: "user-9" });
    expect(gtag).not.toHaveBeenCalledWith(
      "config",
      expect.anything(),
      expect.anything(),
    );
  });

  it("resolves GA ids even when gtag.js never answers (blocked by an ad blocker)", async () => {
    vi.useFakeTimers();
    window.gtag = gtag;
    initAnalytics({ appId: "platform", measurementId: "G-ABC" });

    const pending = getAnalyticsClientIds(500);
    await vi.advanceTimersByTimeAsync(500);
    await expect(pending).resolves.toEqual({});
    vi.useRealTimers();
  });

  it("returns GA client and session ids when gtag answers", async () => {
    window.gtag = (...args: unknown[]) => {
      if (args[0] === "get") {
        const callback = args[3] as (value: unknown) => void;
        callback(args[2] === "client_id" ? "111.222" : 1733720000);
      }
    };
    initAnalytics({ appId: "platform", measurementId: "G-ABC" });

    await expect(getAnalyticsClientIds()).resolves.toEqual({
      clientId: "111.222",
      sessionId: "1733720000",
    });
  });
});

describe("@tbe/analytics delegated capture", () => {
  const gtag = vi.fn();

  beforeEach(() => {
    resetAll();
    gtag.mockReset();
    window.gtag = gtag;
    initAnalytics({ appId: "resources", measurementId: "G-ABC" });
    gtag.mockClear();
  });

  afterEach(() => {
    resetAll();
    document.body.innerHTML = "";
  });

  it("uses the nearest data-tbe-surface as the click's source", () => {
    document.body.innerHTML = `
      <section data-tbe-surface="pricing_card">
        <button data-tbe-analytics-id="buy_now"><span>Buy now</span></button>
      </section>`;
    document.querySelector("span")?.click();

    expect(gtag).toHaveBeenCalledWith(
      "event",
      "ui_click",
      expect.objectContaining({
        element_id: "buy_now",
        click_label: "Buy now",
        source: "pricing_card",
        app_id: "resources",
      }),
    );
  });

  it("skips elements that track themselves", () => {
    document.body.innerHTML = `<button data-tbe-analytics-skip-global>Login</button>`;
    document.querySelector("button")?.click();
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe("@tbe/analytics funnels", () => {
  it("only accepts real funnel ids (not inherited object keys)", () => {
    expect(isAnalyticsFunnelId("checkout")).toBe(true);
    expect(isAnalyticsFunnelId("toString")).toBe(false);
  });
});

describe("@tbe/analytics/server sendServerEvent", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const purchase = {
    name: ANALYTICS_EVENTS.PURCHASE,
    params: {
      transaction_id: "order_1",
      currency: "INR" as const,
      value: 999,
      items: [{ item_id: "course-1", price: 999, quantity: 1 }],
      source: "payment_webhook",
    },
    userId: "user-1",
    clientId: "111.222",
    sessionId: "1733720000",
  };

  it("is skipped when GA4 server credentials are missing", async () => {
    vi.stubEnv("GA4_API_SECRET", "");
    await expect(sendServerEvent(purchase)).resolves.toEqual({
      ok: false,
      skipped: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts a Measurement Protocol payload tagged as coming from the API", async () => {
    vi.stubEnv("GA4_MEASUREMENT_ID", "G-ABC");
    vi.stubEnv("GA4_API_SECRET", "s3cret");
    fetchMock.mockResolvedValue({ ok: true, status: 204 });

    await expect(sendServerEvent(purchase)).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://www.google-analytics.com/mp/collect?measurement_id=G-ABC&api_secret=s3cret",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      client_id: "111.222",
      user_id: "user-1",
      events: [
        {
          name: "purchase",
          params: {
            transaction_id: "order_1",
            currency: "INR",
            value: 999,
            items: [{ item_id: "course-1", price: 999, quantity: 1 }],
            source: "payment_webhook",
            app_id: "api",
            session_id: "1733720000",
            engagement_time_msec: 1,
          },
        },
      ],
    });
  });

  it("reports GA failures instead of throwing", async () => {
    vi.stubEnv("GA4_MEASUREMENT_ID", "G-ABC");
    vi.stubEnv("GA4_API_SECRET", "s3cret");
    fetchMock.mockRejectedValue(new Error("network down"));

    await expect(sendServerEvent(purchase)).resolves.toEqual({
      ok: false,
      error: "network down",
    });
  });
});
