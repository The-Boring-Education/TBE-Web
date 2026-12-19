import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { useSavePlan } from "@/api/pricingApi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  PLAN_PRODUCT_LABELS,
  type PlanAccessType,
  type SubscriptionPlan,
} from "@/types/pricing";
import { apiErrorMessage } from "@/utils/format";

import {
  EMPTY_PLAN_FORM,
  formToPayload,
  type PlanFormData,
  planToForm,
  validatePlanForm,
} from "./planForm";

interface PlanDialogProps {
  open: boolean;
  /** The plan being edited; null creates a new one. */
  plan: SubscriptionPlan | null;
  products: string[];
  existingPlans: SubscriptionPlan[];
  onOpenChange: (open: boolean) => void;
}

const PlanDialog = ({
  open,
  plan,
  products,
  existingPlans,
  onOpenChange,
}: PlanDialogProps) => {
  const savePlan = useSavePlan();
  const [form, setForm] = useState<PlanFormData>(EMPTY_PLAN_FORM);
  const isEditing = plan !== null;

  useEffect(() => {
    if (open) setForm(plan ? planToForm(plan) : EMPTY_PLAN_FORM);
  }, [open, plan]);

  const set = <K extends keyof PlanFormData>(key: K, value: PlanFormData[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validatePlanForm(form);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (
      !isEditing &&
      existingPlans.some(
        (existing) =>
          existing.productType === form.productType &&
          existing.planKey === form.planKey,
      )
    ) {
      toast.error("That product already has a plan with this key. Edit it.");
      return;
    }
    try {
      await savePlan.mutateAsync(formToPayload(form));
      toast.success(isEditing ? "Plan updated" : "Plan created");
      onOpenChange(false);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not save the plan"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit plan" : "New plan"}</DialogTitle>
            <DialogDescription>
              DSA Yatra and On-Campus only sell one-time plans. Learners see
              changes on the pricing page straight away.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Product</Label>
              <Select
                value={form.productType}
                onValueChange={(value) => set("productType", value)}
                disabled={isEditing}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pick a product" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product} value={product}>
                      {PLAN_PRODUCT_LABELS[product] ?? product}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-key">Plan key</Label>
              <Input
                id="plan-key"
                value={form.planKey}
                onChange={(e) => set("planKey", e.target.value)}
                placeholder="lifetime"
                disabled={isEditing}
                maxLength={50}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-price">Price (₹)</Label>
              <Input
                id="plan-price"
                type="number"
                min={1}
                value={form.amountInr}
                onChange={(e) => set("amountInr", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-original">Crossed-out price (₹)</Label>
              <Input
                id="plan-original"
                type="number"
                min={0}
                value={form.originalAmountInr}
                onChange={(e) => set("originalAmountInr", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Access</Label>
              <Select
                value={form.accessType}
                onValueChange={(value) =>
                  set("accessType", value as PlanAccessType)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ONE_TIME">One-time (lifetime)</SelectItem>
                  <SelectItem value="SUBSCRIPTION">Time-limited</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.accessType === "SUBSCRIPTION" ? (
              <div className="space-y-2">
                <Label htmlFor="plan-months">Months</Label>
                <Input
                  id="plan-months"
                  type="number"
                  min={1}
                  value={form.durationMonths}
                  onChange={(e) => set("durationMonths", e.target.value)}
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="plan-name">Name</Label>
              <Input
                id="plan-name"
                value={form.displayName}
                onChange={(e) => set("displayName", e.target.value)}
                placeholder="Lifetime access"
                maxLength={100}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-order">Display order</Label>
              <Input
                id="plan-order"
                type="number"
                value={form.sortOrder}
                onChange={(e) => set("sortOrder", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="plan-description">Description</Label>
            <Textarea
              id="plan-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              maxLength={500}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="plan-features">Features (one per line)</Label>
            <Textarea
              id="plan-features"
              value={form.features}
              onChange={(e) => set("features", e.target.value)}
              rows={5}
            />
          </div>

          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-2">
              <Switch
                id="plan-popular"
                checked={form.isPopular}
                onCheckedChange={(checked) => set("isPopular", checked)}
              />
              <Label htmlFor="plan-popular">Popular</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="plan-active"
                checked={form.isActive}
                onCheckedChange={(checked) => set("isActive", checked)}
              />
              <Label htmlFor="plan-active">Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savePlan.isPending}>
              {savePlan.isPending ? "Saving..." : "Save plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PlanDialog;
