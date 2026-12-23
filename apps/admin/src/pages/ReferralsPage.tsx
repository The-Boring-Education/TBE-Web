import type {
  AdminReferralFlagReason,
  AdminReferralStatusFilter,
} from "@tbe/types";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Gift,
  Percent,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";

import { useAdminReferrals } from "@/api/referralsApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type AdminEnv, getAdminEnvironment } from "@/hooks/useEnvironment";
import { formatDateTime } from "@/utils/format";

const PAGE_SIZE = 20;

const ENVIRONMENT_LABELS: Record<AdminEnv, string> = {
  local: "Local",
  dev: "Dev",
  prod: "Production",
};

const FLAG_REASON_LABELS: Record<AdminReferralFlagReason, string> = {
  HIGH_UNCONVERTED_COUNT: "High Unconverted",
  BURST_SAME_DOMAIN: "Same-Domain Burst",
  RAPID_JOIN_BURST: "Rapid Join Burst",
};

const ReferralsPage = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<AdminReferralStatusFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const { data, isLoading, isError, refetch } = useAdminReferrals({
    page,
    limit: PAGE_SIZE,
    status,
    search: appliedSearch,
  });

  const environmentLabel = ENVIRONMENT_LABELS[getAdminEnvironment()];

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleStatusChange = (nextStatus: string) => {
    setPage(1);
    setStatus(nextStatus as AdminReferralStatusFilter);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Gift className="text-purple-700" /> Referrals Overview
          </h1>
          <p className="text-sm text-gray-500">
            Read-only visibility into referral conversions, Lifetime Points
            awarded, and suspicious activity.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isLoading}
        >
          <RefreshCw className="mr-2 h-4 w-4" /> Refresh
        </Button>
      </div>

      {/* Rollout Status Banner */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              Referral System in {environmentLabel}
              {data ? (
                <Badge variant={data.enabled ? "default" : "outline"}>
                  {data.enabled ? "On" : "Off"}
                </Badge>
              ) : null}
            </CardTitle>
            <CardDescription>
              {data?.enabled
                ? "Learners can access /referrals and apply referral codes during onboarding."
                : "Feature is currently off for learners. Toggle it in Site Settings when ready to roll out."}
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/site-settings">
              <SlidersHorizontal className="mr-2 h-4 w-4" /> Manage in Site
              Settings
            </Link>
          </Button>
        </CardHeader>
      </Card>

      {isError && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load referrals overview.
          <Button onClick={() => void refetch()} size="sm" variant="outline">
            Retry
          </Button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Referrals (Joined)</CardDescription>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data?.totals.totalJoined ?? (isLoading ? "…" : 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Successful</CardDescription>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data?.totals.totalSuccessful ?? (isLoading ? "…" : 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Conversion Rate</CardDescription>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data ? `${data.totals.conversionRate}%` : isLoading ? "…" : "0%"}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Lifetime Points Awarded</CardDescription>
            <Award className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data?.totals.totalPointsAwarded ?? (isLoading ? "…" : 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Read-only Suspicious Activity Flags */}
      {data && data.flags.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Suspicious
              Activity Signals ({data.flags.length})
            </CardTitle>
            <CardDescription>
              Read-only heuristics highlighting unusual referral patterns for
              manual monitoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.flags.map((flag, idx) => (
              <div
                key={`${flag.referrerId}-${flag.reason}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-3 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="font-medium text-gray-900">
                    {flag.referrerName || "Unnamed Learner"}{" "}
                    <span className="font-mono text-xs text-gray-500">
                      ({flag.referralCode})
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {flag.referrerEmail}
                  </div>
                  <div className="text-xs text-amber-800">{flag.detail}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600">
                    Joined: {flag.joinedCount} · Successful:{" "}
                    {flag.successfulCount}
                  </span>
                  <Badge variant="destructive">
                    {FLAG_REASON_LABELS[flag.reason]}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Search, Filter & Paginated Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Referral Records</CardTitle>
              <CardDescription>
                {data?.pagination.total ?? 0} matching records
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2"
              >
                <div className="relative w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search code, name, or email..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  Search
                </Button>
              </form>

              <Select value={status} onValueChange={handleStatusChange}>
                <SelectTrigger className="w-40" aria-label="Filter status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="JOINED">Joined</SelectItem>
                  <SelectItem value="SUCCESSFUL">Successful</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Joined</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Referrer</TableHead>
                  <TableHead>Referee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && !data ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center">
                      Loading referrals…
                    </TableCell>
                  </TableRow>
                ) : !data || data.referrals.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-gray-500"
                    >
                      No referral records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.referrals.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap text-xs text-gray-600">
                        {formatDateTime(row.joinedAt)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold">
                        {row.referralCode}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">
                          {row.referrer.name || "—"}
                        </div>
                        <div className="text-xs text-gray-500">
                          {row.referrer.email || "—"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">
                          {row.referee.name || "—"}
                        </div>
                        <div className="text-xs text-gray-500">
                          {row.referee.email || "—"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            row.status === "SUCCESSFUL"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {row.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {row.rewardPoints}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {data && data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">
                Page {data.pagination.page} of {data.pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={data.pagination.page <= 1}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setPage((p) => Math.min(data.pagination.totalPages, p + 1))
                  }
                  disabled={data.pagination.page >= data.pagination.totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ReferralsPage;
