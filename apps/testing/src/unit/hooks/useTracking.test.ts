import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ isReady: true, asPath: "/" }));
const auth = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));

vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("@tbe/auth", () => ({ useAuth: () => auth }));

const gtag = vi.fn();

const eventsNamed = (name: string) =>
  gtag.mock.calls.filter(([cmd, event]) => cmd === "event" && event === name);

/** Fresh module graph per test so GA init / page-view dedupe state does not leak. */
const loadUseTracking = async () => {
  vi.resetModules();
  return (await import("@tbe/hooks/useTracking")).default;
};

describe("useTracking (Pages Router analytics shell)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_ANALYTICS_ID", "G-TEST123");
    window.gtag = gtag;
    gtag.mockReset();
    sessionStorage.clear();
    router.isReady = true;
    router.asPath = "/courses?tab=all";
    auth.user = null;
    auth.isLoading = false;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete window.gtag;
  });

  it("configures GA without an automatic page_view and tags every event with the app id", async () => {
    const useTracking = await loadUseTracking();
    renderHook(() => useTracking("platform"));

    expect(gtag).toHaveBeenCalledWith("set", { app_id: "platform" });
    expect(gtag).toHaveBeenCalledWith("config", "G-TEST123", {
      send_page_view: false,
    });
    expect(eventsNamed("page_view")).toHaveLength(1);
    expect(eventsNamed("page_view")[0]?.[2]).toMatchObject({
      app_id: "platform",
      page_path: "/courses",
    });
  });

  it("sends one page_view per URL — re-renders and extra hook instances do not inflate it", async () => {
    const useTracking = await loadUseTracking();
    const { rerender } = renderHook(() => useTracking("platform"));
    rerender();
    renderHook(() => useTracking("platform"));
    expect(eventsNamed("page_view")).toHaveLength(1);

    router.asPath = "/courses/react";
    rerender();
    expect(eventsNamed("page_view")).toHaveLength(2);
  });

  it("waits for the router before sending the first page_view", async () => {
    router.isReady = false;
    const useTracking = await loadUseTracking();
    const { rerender } = renderHook(() => useTracking("dsayatra"));
    expect(eventsNamed("page_view")).toHaveLength(0);

    router.isReady = true;
    rerender();
    expect(eventsNamed("page_view")).toHaveLength(1);
  });

  it("sets GA User-ID via `set` (no extra page_view) and sends sign_up queued by the auth callback", async () => {
    const useTracking = await loadUseTracking();
    const { queueAuthEvent } = await import("@tbe/analytics");
    queueAuthEvent({ userId: "user-1", isNewUser: true });
    auth.user = { id: "user-1" };

    renderHook(() => useTracking("platform"));

    expect(gtag).toHaveBeenCalledWith("set", { user_id: "user-1" });
    expect(eventsNamed("sign_up")).toHaveLength(1);
    expect(eventsNamed("sign_up")[0]?.[2]).toMatchObject({ method: "google" });
    expect(eventsNamed("page_view")).toHaveLength(1);
    expect(gtag.mock.calls.filter(([cmd]) => cmd === "config")).toHaveLength(1);
  });

  it("sends logout and clears the GA User-ID when the user signs out", async () => {
    const useTracking = await loadUseTracking();
    auth.user = { id: "user-2" };
    const { rerender } = renderHook(() => useTracking("platform"));

    act(() => {
      auth.user = null;
    });
    rerender();

    expect(eventsNamed("logout")).toHaveLength(1);
    expect(gtag).toHaveBeenLastCalledWith("set", { user_id: null });
  });

  it("does nothing auth-related while auth is still loading", async () => {
    const useTracking = await loadUseTracking();
    const { queueAuthEvent } = await import("@tbe/analytics");
    queueAuthEvent({ userId: "user-3", isNewUser: false });
    auth.isLoading = true;

    renderHook(() => useTracking("platform"));

    expect(eventsNamed("login")).toHaveLength(0);
    expect(gtag).not.toHaveBeenCalledWith("set", { user_id: "user-3" });
  });
});
