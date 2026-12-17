import { isSellablePlan, PRODUCT_CATALOG } from "@tbe/constants";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
  useDeletePlan,
  useSavePlan,
  useSubscriptionPlans,
} from "@/api/pricingApi";
import PlanDialog from "@/components/pricing/PlanDialog";
import { DataTable } from "@/components/tables/DataTable";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { PLAN_PRODUCT_LABELS, type SubscriptionPlan } from "@/types/pricing";
import { apiErrorMessage, formatInr } from "@/utils/format";

/** Products priced from plans, in catalog order. */
const PLAN_PRODUCTS = Object.entries(PRODUCT_CATALOG)
  .filter(([, entry]) => entry.pricing === "SUBSCRIPTION_PLAN")
  .map(([productType]) => productType);

const productLabel = (productType: string) =>
  PLAN_PRODUCT_LABELS[productType] ?? productType;

const accessLabel = (plan: SubscriptionPlan) => {
  if (plan.durationMonths > 0) {
    return `${plan.durationMonths} ${plan.durationMonths === 1 ? "month" : "months"}`;
  }
  return plan.accessType === "ONE_TIME" ? "One-time" : "No end date";
};

const SaleStatus = ({ plan }: { plan: SubscriptionPlan }) => {
  if (plan.isSellable) return <Badge>On sale</Badge>;
  if (isSellablePlan(plan.productType, { ...plan, isActive: true })) {
    return <span className="text-sm text-gray-400">Off</span>;
  }
  return (
    <Badge
      variant="destructive"
      title={`${productLabel(plan.productType)} only sells one-time plans with no duration`}
    >
      Not sellable
    </Badge>
  );
};

const PricingPage = () => {
  const {
    data: plans = [],
    isLoading,
    isError,
    refetch,
  } = useSubscriptionPlans();
  const savePlan = useSavePlan();
  const deletePlan = useDeletePlan();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<SubscriptionPlan | null>(
    null,
  );
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const groups = useMemo(() => {
    const order = [
      ...PLAN_PRODUCTS,
      ...plans
        .map((plan) => plan.productType)
        .filter((type) => !PLAN_PRODUCTS.includes(type)),
    ];
    return [...new Set(order)]
      .map((productType) => ({
        productType,
        plans: plans.filter((plan) => plan.productType === productType),
      }))
      .filter((group) => group.plans.length > 0);
  }, [plans]);

  const openCreate = () => {
    setEditingPlan(null);
    setDialogOpen(true);
  };

  const openEdit = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setDialogOpen(true);
  };

  const toggleActive = async (plan: SubscriptionPlan, isActive: boolean) => {
    setTogglingId(plan._id);
    try {
      await savePlan.mutateAsync({
        productType: plan.productType,
        planKey: plan.planKey,
        amountInr: plan.amountInr,
        isActive,
      });
      toast.success(isActive ? "Plan switched on" : "Plan switched off");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not update the plan"));
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deletingPlan) return;
    try {
      await deletePlan.mutateAsync({
        productType: deletingPlan.productType,
        planKey: deletingPlan.planKey,
      });
      toast.success("Plan deleted");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not delete the plan"));
    } finally {
      setDeletingPlan(null);
    }
  };

  const columns = [
    {
      id: "plan",
      header: "Plan",
      cell: (plan: SubscriptionPlan) => (
        <div>
          <div className="font-medium">{plan.displayName || plan.planKey}</div>
          <div className="font-mono text-xs text-gray-500">{plan.planKey}</div>
        </div>
      ),
    },
    {
      id: "amountInr",
      header: "Price",
      cell: (plan: SubscriptionPlan) => formatInr(plan.amountInr),
    },
    {
      id: "originalAmountInr",
      header: "Crossed-out",
      cell: (plan: SubscriptionPlan) =>
        plan.originalAmountInr ? (
          <span className="text-gray-500 line-through">
            {formatInr(plan.originalAmountInr)}
          </span>
        ) : (
          "-"
        ),
    },
    {
      id: "access",
      header: "Access",
      cell: accessLabel,
    },
    {
      id: "isActive",
      header: "Active",
      cell: (plan: SubscriptionPlan) => (
        <Switch
          checked={plan.isActive}
          disabled={togglingId === plan._id}
          onCheckedChange={(checked) => toggleActive(plan, checked)}
          aria-label={`${plan.isActive ? "Switch off" : "Switch on"} ${plan.planKey}`}
        />
      ),
    },
    {
      id: "isPopular",
      header: "Popular",
      cell: (plan: SubscriptionPlan) => (plan.isPopular ? "Yes" : "-"),
    },
    {
      id: "sortOrder",
      header: "Order",
      cell: (plan: SubscriptionPlan) => plan.sortOrder,
    },
    {
      id: "isSellable",
      header: "Sale",
      cell: (plan: SubscriptionPlan) => <SaleStatus plan={plan} />,
    },
    {
      id: "actions",
      header: "",
      cell: (plan: SubscriptionPlan) => (
        <div className="flex gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => openEdit(plan)}
            aria-label={`Edit ${plan.planKey}`}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setDeletingPlan(plan)}
            aria-label={`Delete ${plan.planKey}`}
          >
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pricing</h1>
          <p className="text-sm text-gray-500">
            Plans and prices learners see on each product's pricing page.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          New plan
        </Button>
      </div>

      {isError ? (
        <div className="flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load plans.
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <DataTable columns={columns} data={[]} isLoading searchable={false} />
      ) : null}

      {!isLoading && !isError && groups.length === 0 ? (
        <p className="text-sm text-gray-500">No plans yet.</p>
      ) : null}

      {groups.map((group) => (
        <Card key={group.productType}>
          <CardHeader>
            <CardTitle>{productLabel(group.productType)}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              columns={columns}
              data={group.plans}
              searchable={false}
            />
          </CardContent>
        </Card>
      ))}

      <PlanDialog
        open={dialogOpen}
        plan={editingPlan}
        products={PLAN_PRODUCTS}
        existingPlans={plans}
        onOpenChange={setDialogOpen}
      />

      <AlertDialog
        open={deletingPlan !== null}
        onOpenChange={(open) => !open && setDeletingPlan(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {deletingPlan?.displayName || deletingPlan?.planKey}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Learners can no longer buy it, and it cannot be undone. To stop
              selling a plan, switching it off is enough.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PricingPage;
