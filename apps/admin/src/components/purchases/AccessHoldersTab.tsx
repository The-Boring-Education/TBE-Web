import { Search, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";

import { useAccessRecords } from "@/api/purchasesApi";
import { DataTable } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  type AccessRecordRow,
  type AccessRecordSource,
  ONE_TIME_PRODUCT_LABELS,
  type OneTimeProductType,
} from "@/types/payments";
import { ALL, formatDateTime } from "@/utils/format";

import GrantAccessDialog from "./GrantAccessDialog";
import RevokeAccessDialog from "./RevokeAccessDialog";

const PAGE_SIZE = 20;

const SOURCE_LABEL: Record<AccessRecordSource, string> = {
  PURCHASE: "Purchase",
  ADMIN_GRANT: "Admin grant",
  BACKFILL: "Backfill",
};

const AccessHoldersTab = () => {
  const [productType, setProductType] = useState<string>(ALL);
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [grantOpen, setGrantOpen] = useState(false);
  const [revoking, setRevoking] = useState<AccessRecordRow | null>(null);

  const { data, isLoading, isError, refetch } = useAccessRecords({
    productType:
      productType === ALL ? undefined : (productType as OneTimeProductType),
    q: search || undefined,
    includeRevoked,
    page,
    limit: PAGE_SIZE,
  });
  const total = data?.total ?? 0;

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
  };

  const columns = [
    {
      id: "learner",
      header: "Learner",
      cell: (row: AccessRecordRow) =>
        row.learner ? (
          <div>
            <div className="font-medium">{row.learner.name}</div>
            <div className="text-xs text-gray-500">{row.learner.email}</div>
          </div>
        ) : (
          <span className="text-gray-400">Deleted user</span>
        ),
    },
    {
      id: "productType",
      header: "Product",
      cell: (row: AccessRecordRow) =>
        ONE_TIME_PRODUCT_LABELS[row.productType] ?? row.productType,
    },
    {
      id: "source",
      header: "Source",
      cell: (row: AccessRecordRow) => (
        <div>
          <div>{row.source ? SOURCE_LABEL[row.source] : "Unknown"}</div>
          {row.orderId ? (
            <div className="font-mono text-xs text-gray-500">{row.orderId}</div>
          ) : null}
        </div>
      ),
    },
    {
      id: "grantedBy",
      header: "Granted by",
      cell: (row: AccessRecordRow) => (
        <div className="max-w-xs">
          <div>{row.grantedBy ?? "-"}</div>
          {row.note ? (
            <div className="text-xs text-gray-500">{row.note}</div>
          ) : null}
        </div>
      ),
    },
    {
      id: "startDate",
      header: "Since",
      cell: (row: AccessRecordRow) => (
        <span className="whitespace-nowrap">
          {formatDateTime(row.startDate)}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (row: AccessRecordRow) => (
        <div className="max-w-xs">
          <Badge
            variant={
              row.status === "ACTIVE"
                ? "default"
                : row.status === "REVOKED"
                  ? "destructive"
                  : "secondary"
            }
          >
            {row.status === "ACTIVE"
              ? "Active"
              : row.status === "REVOKED"
                ? "Revoked"
                : "Ended"}
          </Badge>
          {row.status === "REVOKED" ? (
            <div className="mt-1 text-xs text-gray-500">
              {row.revokedBy}
              {row.revokedAt ? `, ${formatDateTime(row.revokedAt)}` : ""}
              {row.revokeNote ? `: ${row.revokeNote}` : ""}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: (row: AccessRecordRow) =>
        row.status === "ACTIVE" && row.learner ? (
          <Button size="sm" variant="outline" onClick={() => setRevoking(row)}>
            Revoke
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={onSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Email"
              maxLength={100}
              className="w-64 pl-10"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <Select
          value={productType}
          onValueChange={(value) => {
            setProductType(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All products</SelectItem>
            {Object.entries(ONE_TIME_PRODUCT_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Switch
            id="include-revoked"
            checked={includeRevoked}
            onCheckedChange={(checked) => {
              setIncludeRevoked(checked);
              setPage(1);
            }}
          />
          <Label htmlFor="include-revoked">Include revoked</Label>
        </div>

        <Button className="ml-auto" onClick={() => setGrantOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Grant access
        </Button>
      </div>

      {isError ? (
        <div className="flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load access holders.
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">
          {total} {total === 1 ? "record" : "records"}
        </p>
      )}

      <DataTable
        columns={columns}
        data={data?.rows ?? []}
        isLoading={isLoading}
        searchable={false}
        pagination={{
          pageSize: PAGE_SIZE,
          pageIndex: page - 1,
          pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
          onPageChange: (index) => setPage(index + 1),
        }}
      />

      <GrantAccessDialog open={grantOpen} onOpenChange={setGrantOpen} />
      <RevokeAccessDialog record={revoking} onClose={() => setRevoking(null)} />
    </div>
  );
};

export default AccessHoldersTab;
