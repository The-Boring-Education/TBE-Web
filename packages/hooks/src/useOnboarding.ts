import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import { getOnboardingConfig, isValidOnboardingProduct } from "@tbe/config";
import { CACHE_TIMES, queryKeys, useQuery } from "@tbe/query";
import type {
  BaseUser,
  UseOnboardingProps,
  UseOnboardingReturn,
} from "@tbe/types";
import { sendRequest } from "@tbe/utils/api";
import {
  clearReferralAttribution,
  normalizeReferralCode,
} from "@tbe/utils/referral";
import { useEffect, useState } from "react";

import { getSafeOnboardingRedirect } from "./safeOnboardingRedirect";

export default function useOnboarding({
  userId,
  productId,
  redirect,
  token,
  from,
  initialReferralCode,
  apiBaseUrl,
}: UseOnboardingProps): UseOnboardingReturn {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState(true);
  const [usernameChecking, setUsernameChecking] = useState(false);
  const [referralValid, setReferralValid] = useState(true);
  const [referralChecking, setReferralChecking] = useState(false);

  const config = getOnboardingConfig(productId);

  const stepNumbersWithFields = config
    ? Array.from(new Set(config.fields.map((f) => f.step))).sort(
        (a, b) => a - b,
      )
    : [];
  const totalSteps = stepNumbersWithFields.length;

  const getActualStepNumber = (visibleStep: number) =>
    stepNumbersWithFields[visibleStep - 1];

  const { data: user, isLoading: loading } = useQuery<BaseUser | null>({
    queryKey: queryKeys.user.detail(userId ?? ""),
    queryFn: async () => {
      const response = await sendRequest({
        url: `/user?userId=${userId}`,
        method: "GET",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        baseURL: apiBaseUrl,
      });

      if (response.success && response.data) {
        return response.data as BaseUser;
      }
      return null;
    },
    ...CACHE_TIMES.STANDARD,
    enabled: !!userId && isValidOnboardingProduct(productId),
  });

  // Prefill form when user data arrives
  useEffect(() => {
    if (user && config) {
      const prefillData: Record<string, unknown> = {};
      config.fields.forEach((field) => {
        if (field.prefill?.fromUser) {
          prefillData[field.name] = field.prefill.fromUser(user);
        } else {
          prefillData[field.name] =
            field.prefill?.defaultValue ||
            (field.type === "multiselect" ? [] : "");
        }
      });
      const initialRef = normalizeReferralCode(initialReferralCode);
      if (initialRef) {
        prefillData.referralCode = initialRef;
      }
      setForm(prefillData);
    }
  }, [user, config, initialReferralCode]);

  useEffect(() => {
    setForm({});
    setStep(1);
  }, [productId]);

  const handleNext = () => {
    try {
      trackEvent(ANALYTICS_EVENTS.ONBOARDING_STEP_NEXT, {
        product_id: productId,
        step,
        source: "onboarding_form",
      });
    } catch {}
    setStep((s) => Math.min(s + 1, totalSteps));
  };

  const handleBack = () => {
    try {
      trackEvent(ANALYTICS_EVENTS.ONBOARDING_STEP_BACK, {
        product_id: productId,
        step,
        source: "onboarding_form",
      });
    } catch {}
    setStep((s) => Math.max(s - 1, 1));
  };

  const handleFinish = async () => {
    if (!config) {
      setError("Invalid product configuration");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      trackEvent(ANALYTICS_EVENTS.ONBOARDING_SUBMIT, {
        product_id: productId,
        source: "onboarding_form",
      });
    } catch {}

    try {
      const payload = config.api.transformPayload(form, userId, from);
      const endpoint =
        typeof config.api.endpoint === "function"
          ? config.api.endpoint(userId)
          : config.api.endpoint;

      const response = await sendRequest({
        url: endpoint,
        method: config.api.method,
        body: payload,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        baseURL: apiBaseUrl,
      });

      if (response.success) {
        clearReferralAttribution();
        try {
          trackEvent(ANALYTICS_EVENTS.ONBOARDING_COMPLETE, {
            product_id: productId,
            source: "onboarding_form",
          });
          trackEvent(ANALYTICS_EVENTS.USER_ACTIVATED, {
            product_id: productId,
            source: "onboarding_form",
          });
          const submittedRef = normalizeReferralCode(form.referralCode);
          if (submittedRef) {
            const initialRef = normalizeReferralCode(initialReferralCode);
            trackEvent(ANALYTICS_EVENTS.REFERRAL_CODE_APPLY, {
              source: "onboarding_form",
              via:
                initialRef && initialRef === submittedRef ? "link" : "manual",
            });
          }
        } catch {}

        // Ensure the personalization animation plays smoothly for at least 3 seconds
        await new Promise((resolve) => setTimeout(resolve, 3000));

        setSubmitting(false);

        if (redirect) {
          window.location.href = getSafeOnboardingRedirect(redirect);
        }
      } else {
        setSubmitting(false);
        throw new Error(response.error || "Submission failed");
      }
    } catch (err: any) {
      setSubmitting(false);
      const errorMessage = err.message || "Submission failed";
      setError(errorMessage);

      try {
        trackEvent(ANALYTICS_EVENTS.ONBOARDING_ERROR, {
          product_id: productId,
          error_message: errorMessage,
          source: "onboarding_form",
        });
      } catch {}
    }
  };

  const isFieldValid = () => {
    if (!config) return false;

    const actualStep = getActualStepNumber(step);
    const currentFields = config.fields.filter((f) => f.step === actualStep);

    const fieldsOk = currentFields.every((currentField) => {
      if (!currentField.required) return true;

      const val = form[currentField.name];

      if (currentField.type === "multiselect") {
        return Array.isArray(val) && val.length > 0;
      }

      const hasValue = !!val && val.toString().trim() !== "";

      if (currentField.checkAvailability && hasValue) {
        return usernameAvailable && !usernameChecking;
      }

      return hasValue;
    });

    if (!fieldsOk) return false;
    if (
      actualStep === 1 &&
      typeof form.referralCode === "string" &&
      form.referralCode.trim()
    ) {
      return referralValid && !referralChecking;
    }
    return true;
  };

  return {
    user: user ?? null,
    step,
    form,
    setForm,
    loading,
    error,
    submitting,
    config,
    totalSteps,
    handleNext,
    handleBack,
    handleFinish,
    isFieldValid: isFieldValid(),
    setUsernameAvailability: setUsernameAvailable,
    setUsernameChecking,
    setReferralValidation: (valid: boolean, checking: boolean) => {
      setReferralValid(valid);
      setReferralChecking(checking);
    },
  };
}
