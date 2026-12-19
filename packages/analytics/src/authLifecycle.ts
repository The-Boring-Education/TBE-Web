import { identifyUser, resetUser, trackEvent } from "./client";
import { ANALYTICS_EVENTS } from "./events";

const PENDING_AUTH_EVENT_KEY = "tbe_pending_auth_analytics";

export interface PendingAuthEvent {
  userId: string;
  isNewUser: boolean;
}

/**
 * Called by the OAuth callback right before it redirects. The next page load
 * (where GA is ready) sends `sign_up` or `login` via `flushAuthLifecycle`.
 */
export const queueAuthEvent = (event: PendingAuthEvent): void => {
  if (typeof window === "undefined" || !event.userId) return;
  try {
    sessionStorage.setItem(PENDING_AUTH_EVENT_KEY, JSON.stringify(event));
  } catch {
    /* storage unavailable (private mode) — skip */
  }
};

const consumePendingAuthEvent = (): PendingAuthEvent | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PENDING_AUTH_EVENT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_AUTH_EVENT_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingAuthEvent>;
    return typeof parsed.userId === "string" && parsed.userId
      ? { userId: parsed.userId, isNewUser: parsed.isNewUser === true }
      : null;
  } catch {
    return null;
  }
};

/**
 * Sync GA4 User-ID with the resolved auth state and emit `login` / `sign_up` /
 * `logout`. Returns the user id to remember for the next call.
 */
export const flushAuthLifecycle = (
  userId: string | null,
  previousUserId: string | null,
): string | null => {
  const pending = consumePendingAuthEvent();
  const currentUserId = userId ?? pending?.userId ?? null;

  if (currentUserId) {
    identifyUser(currentUserId);
    if (pending) {
      trackEvent(
        pending.isNewUser ? ANALYTICS_EVENTS.SIGN_UP : ANALYTICS_EVENTS.LOGIN,
        { method: "google" },
      );
    }
    return currentUserId;
  }

  if (previousUserId) {
    trackEvent(ANALYTICS_EVENTS.LOGOUT, {});
    resetUser();
  }
  return null;
};
