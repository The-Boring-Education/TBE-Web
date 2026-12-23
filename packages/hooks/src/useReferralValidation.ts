import type { ValidateReferralResponse } from "@tbe/types";
import {
  normalizeReferralCode,
  REFERRAL_VALIDATION_MESSAGES,
  validateReferralCodeRequest,
} from "@tbe/utils/referral";
import { useEffect, useState } from "react";

export interface UseReferralValidationResult {
  checking: boolean;
  result: ValidateReferralResponse | null;
  isValidForSubmit: boolean;
  message: string | null;
}

/**
 * Debounced client validation for the optional onboarding referral code input.
 * Empty input is always valid; non-empty input checks format first, then the API.
 */
export const useReferralValidation = ({
  code,
  enabled,
  token,
  apiBaseUrl,
}: {
  code: string;
  enabled: boolean;
  token?: string;
  apiBaseUrl?: string;
}): UseReferralValidationResult => {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ValidateReferralResponse | null>(null);

  const trimmed = code.trim();
  const normalized = trimmed ? normalizeReferralCode(trimmed) : null;

  useEffect(() => {
    if (!enabled || !trimmed) {
      setChecking(false);
      setResult(null);
      return;
    }

    if (!normalized) {
      setChecking(false);
      setResult({ valid: false, reason: "INVALID_FORMAT" });
      return;
    }

    let cancelled = false;
    setChecking(true);

    const timer = setTimeout(async () => {
      const response = await validateReferralCodeRequest({
        code: normalized,
        token,
        apiBaseUrl,
      });
      if (cancelled) return;
      setChecking(false);
      setResult(response);
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, trimmed, normalized, token, apiBaseUrl]);

  if (!enabled || !trimmed) {
    return {
      checking: false,
      result: null,
      isValidForSubmit: true,
      message: null,
    };
  }

  if (checking) {
    return {
      checking: true,
      result: null,
      isValidForSubmit: false,
      message: "Checking referral code...",
    };
  }

  if (result?.valid) {
    const message = result.referrerFirstName
      ? `Referred by ${result.referrerFirstName}`
      : "Valid referral code!";
    return { checking: false, result, isValidForSubmit: true, message };
  }

  if (result && !result.valid) {
    const message = result.reason
      ? REFERRAL_VALIDATION_MESSAGES[result.reason]
      : "Invalid referral code.";
    return { checking: false, result, isValidForSubmit: false, message };
  }

  return {
    checking: false,
    result: null,
    isValidForSubmit: true,
    message: null,
  };
};
