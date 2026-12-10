import { SITE_SETTING_DETAILS } from "@tbe/constants";
import type { SiteSettingRecord } from "@tbe/types";
import { format } from "date-fns";
import { RefreshCw, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  useSiteSettingRecords,
  useUpdateSiteSetting,
} from "@/api/siteSettingsApi";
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
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { type AdminEnv, getAdminEnvironment } from "@/hooks/useEnvironment";

const ENVIRONMENT_LABELS: Record<AdminEnv, string> = {
  local: "Local",
  dev: "Dev",
  prod: "Production",
};

const describeLastChange = (record: SiteSettingRecord): string => {
  if (record.isDefault || !record.updatedAt) {
    return "Default — never changed";
  }
  const when = format(new Date(record.updatedAt), "d MMM yyyy, h:mm a");
  return `Changed by ${record.updatedBy?.email ?? "unknown"} on ${when}`;
};

const SiteSettingsPage = () => {
  const {
    data: records,
    isLoading,
    isError,
    refetch,
  } = useSiteSettingRecords();
  const updateSetting = useUpdateSiteSetting();
  const [pendingRecord, setPendingRecord] = useState<SiteSettingRecord | null>(
    null,
  );
  // Kept separate from pendingRecord so the dialog text stays intact while it animates closed.
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const environment = getAdminEnvironment();
  const environmentLabel = ENVIRONMENT_LABELS[environment];

  const handleConfirm = async () => {
    if (!pendingRecord) return;
    const nextValue = !pendingRecord.value;
    const { label } = SITE_SETTING_DETAILS[pendingRecord.key];

    try {
      await updateSetting.mutateAsync({
        key: pendingRecord.key,
        value: nextValue,
      });
      toast.success(
        `${label} turned ${nextValue ? "on" : "off"} in ${environmentLabel}`,
      );
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          `Failed to update ${label}`,
      );
    } finally {
      setIsConfirmOpen(false);
    }
  };

  const pendingDetails = pendingRecord
    ? SITE_SETTING_DETAILS[pendingRecord.key]
    : null;
  const pendingNextValue = pendingRecord ? !pendingRecord.value : false;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <SlidersHorizontal className="text-purple-700" /> Site Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Switches that change what every learner sees within about 1–2
            minutes, without a release. They apply to this environment only.
          </p>
        </div>
        <Badge variant={environment === "prod" ? "destructive" : "secondary"}>
          {environmentLabel} environment
        </Badge>
      </div>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Loading site settings…</p>
      )}

      {isError && (
        <div className="flex items-center gap-3 text-sm text-red-600">
          Could not load site settings.
          <Button onClick={() => refetch()} size="sm" variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {records.map((record) => {
          const details = SITE_SETTING_DETAILS[record.key];
          return (
            <Card key={record.key}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div className="space-y-1.5">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    {details.label}
                    <Badge variant={record.value ? "default" : "outline"}>
                      {record.value ? "On" : "Off"}
                    </Badge>
                  </CardTitle>
                  <CardDescription>{details.description}</CardDescription>
                  <p className="text-xs text-muted-foreground">
                    {describeLastChange(record)}
                  </p>
                </div>
                <Switch
                  aria-label={`${details.label} switch`}
                  checked={record.value}
                  disabled={updateSetting.isPending}
                  onCheckedChange={() => {
                    setPendingRecord(record);
                    setIsConfirmOpen(true);
                  }}
                />
              </CardHeader>
            </Card>
          );
        })}
      </div>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Turn {pendingDetails?.label} {pendingNextValue ? "on" : "off"} in{" "}
              {environmentLabel}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Every learner on {environmentLabel} will see this within about 1–2
              minutes. You can switch it back at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateSetting.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={updateSetting.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirm();
              }}
            >
              Turn {pendingNextValue ? "on" : "off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SiteSettingsPage;
