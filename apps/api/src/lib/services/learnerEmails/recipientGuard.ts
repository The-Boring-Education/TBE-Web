import { envConfig } from "@/lib/constants";

/**
 * LEARNER_EMAIL_RECIPIENTS: "*" allows everyone (Production only), a comma-separated
 * list allows only those addresses, and unset/empty allows nobody (fails closed).
 */
export const isLearnerEmailRecipientAllowed = (
  email: string,
  setting: string = envConfig.LEARNER_EMAIL_RECIPIENTS,
) => {
  const value = (setting || "").trim();
  if (!value) return false;
  if (value === "*") return true;
  const target = email.trim().toLowerCase();
  return value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .some((entry) => entry && entry === target);
};
