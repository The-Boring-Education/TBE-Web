import type {
  PlanAccessType,
  PlanPayload,
  SubscriptionPlan,
} from "@/types/pricing";

/** Plan dialog fields; numbers stay strings while the admin types. */
export interface PlanFormData {
  productType: string;
  planKey: string;
  displayName: string;
  description: string;
  amountInr: string;
  originalAmountInr: string;
  accessType: PlanAccessType;
  durationMonths: string;
  /** One feature per line. */
  features: string;
  isPopular: boolean;
  isActive: boolean;
  sortOrder: string;
}

export const EMPTY_PLAN_FORM: PlanFormData = {
  productType: "",
  planKey: "",
  displayName: "",
  description: "",
  amountInr: "",
  originalAmountInr: "0",
  accessType: "ONE_TIME",
  durationMonths: "0",
  features: "",
  isPopular: false,
  isActive: true,
  sortOrder: "0",
};

export const planToForm = (plan: SubscriptionPlan): PlanFormData => ({
  productType: plan.productType,
  planKey: plan.planKey,
  displayName: plan.displayName ?? "",
  description: plan.description ?? "",
  amountInr: String(plan.amountInr),
  originalAmountInr: String(plan.originalAmountInr ?? 0),
  accessType: plan.accessType,
  durationMonths: String(plan.durationMonths ?? 0),
  features: (plan.features ?? []).join("\n"),
  isPopular: plan.isPopular,
  isActive: plan.isActive,
  sortOrder: String(plan.sortOrder ?? 0),
});

const PLAN_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const toNumber = (value: string) =>
  value.trim() === "" ? Number.NaN : Number(value);

/** The first problem that stops the plan from being saved, or null. */
export const validatePlanForm = (form: PlanFormData): string | null => {
  if (!form.productType) return "Pick a product";
  if (!PLAN_KEY_PATTERN.test(form.planKey)) {
    return "Plan key must be a lowercase slug, like lifetime or 3-months";
  }
  const price = toNumber(form.amountInr);
  if (!Number.isFinite(price) || price <= 0) return "Price must be above 0";
  const original = toNumber(form.originalAmountInr || "0");
  if (!Number.isFinite(original) || (original !== 0 && original < price)) {
    return "Crossed-out price must be 0 or at least the price";
  }
  if (form.accessType === "SUBSCRIPTION") {
    const months = toNumber(form.durationMonths);
    if (!Number.isInteger(months) || months < 1) {
      return "A time-limited plan needs at least 1 month";
    }
  }
  if (!Number.isInteger(toNumber(form.sortOrder || "0"))) {
    return "Display order must be a whole number";
  }
  return null;
};

export const formToPayload = (form: PlanFormData): PlanPayload => ({
  productType: form.productType,
  planKey: form.planKey,
  displayName: form.displayName.trim(),
  description: form.description.trim(),
  amountInr: Number(form.amountInr),
  originalAmountInr: Number(form.originalAmountInr || 0),
  accessType: form.accessType,
  durationMonths:
    form.accessType === "ONE_TIME" ? 0 : Number(form.durationMonths),
  features: form.features
    .split("\n")
    .map((feature) => feature.trim())
    .filter(Boolean),
  isPopular: form.isPopular,
  isActive: form.isActive,
  sortOrder: Number(form.sortOrder || 0),
});
