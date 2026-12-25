import { cashfreeModeFromPaymentLink, getCashfreeMode } from "@tbe/constants";
import { useCallback, useEffect, useState } from "react";

declare global {
  interface Window {
    Cashfree: any;
    CFPaymentSDK?: any;
  }
}

const CASHFREE_SCRIPT_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";
const fakeCheckout =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_PAYMENT_GATEWAY === "fake";

const useCashfreePayment = () => {
  const [isCashfreeLoaded, setIsCashfreeLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCashfreeSDK = useCallback(() => {
    const script = document.createElement("script");
    script.src = CASHFREE_SCRIPT_URL;
    script.async = true;

    script.onload = () => {
      if (window.Cashfree || window.CFPaymentSDK) {
        setIsCashfreeLoaded(true);
      } else {
        setError(
          "Payment gateway initialization failed. Please refresh the page.",
        );
      }
    };

    script.onerror = () => {
      setError("Failed to load payment gateway. Please try again.");
      setIsCashfreeLoaded(false);
    };

    document.body.appendChild(script);
  }, []);

  const cleanupCashfreeSDK = () => {
    const script = document.querySelector(
      `script[src="${CASHFREE_SCRIPT_URL}"]`,
    );
    if (script) {
      document.body.removeChild(script);
    }
  };

  useEffect(() => {
    if (fakeCheckout) {
      setIsCashfreeLoaded(true);
      return;
    }
    if (!window.Cashfree && !window.CFPaymentSDK) {
      loadCashfreeSDK();
    } else {
      setIsCashfreeLoaded(true);
    }

    return cleanupCashfreeSDK;
  }, [loadCashfreeSDK]);

  /**
   * @param returnUrlAfterPayment - **Absolute** URL Cashfree redirects to after payment
   * (`redirectTarget: "_self"`). Defaults to `window.location.href`. Use your app’s
   * `/payment/status?order_id=...&next=...` here — if this is the checkout page, a full
   * redirect reloads the app and `onSuccess` may never run.
   * @param paymentLink - Hosted checkout URL from create-order. Its host picks the
   * SDK mode (`api.cashfree.com` → production, `sandbox.cashfree.com` → sandbox)
   * so the browser opens the same environment that created the session.
   */
  const launchPayment = async (
    paymentSessionId: string,
    onSuccess?: (data: any) => void,
    onFailure?: (data: any) => void,
    onClose?: () => void,
    returnUrlAfterPayment?: string,
    paymentLink?: string,
  ) => {
    if (fakeCheckout) {
      const url = new URL(paymentLink ?? "");
      if (
        url.origin !== new URL(process.env.NEXT_PUBLIC_API_URL ?? "").origin ||
        !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        url.pathname !== "/api/v1/payment/fake/checkout"
      ) {
        throw new Error("Expected local test checkout");
      }
      const next =
        returnUrlAfterPayment &&
        new URL(returnUrlAfterPayment).searchParams.get("next");
      if (next) url.searchParams.set("next", next);
      window.location.assign(url.href);
      return;
    }
    const PaymentSDK = window.Cashfree || window.CFPaymentSDK;
    if (!PaymentSDK) {
      throw new Error(
        "Payment gateway is not available. Please refresh the page and try again.",
      );
    }

    const mode =
      cashfreeModeFromPaymentLink(paymentLink) ??
      (getCashfreeMode() === "production" ? "production" : "sandbox");

    const cashfree = new PaymentSDK({
      mode,
    });

    const returnUrl = returnUrlAfterPayment ?? window.location.href;

    await cashfree.checkout({
      paymentSessionId,
      returnUrl,
      redirectTarget: "_self",
      onSuccess,
      onFailure,
      onClose,
    });
  };

  return {
    isCashfreeLoaded,
    error,
    launchPayment,
  };
};

export default useCashfreePayment;
