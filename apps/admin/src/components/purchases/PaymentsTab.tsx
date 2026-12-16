import { Search } from "lucide-react";
import { type FormEvent, useState } from "react";

import { usePayments } from "@/api/purchasesApi";
import { DataTable } from "@/components/tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ONE_TIME_PRODUCT_LABELS,
  type OneTimeProductType,
  type PaymentFulfillmentStatus,
  type PaymentRow,
  type PaymentStatus,
} from "@/types/payments";
import { ALL, formatDateTime, formatInr } from "@/utils/format";

const PAGE_SIZE = 20;

const PAYMENT_STATUS_VARIANT: Record<
  PaymentStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  SUCCESS: "default",
  PENDING: "secondary",
  FAILED: "destructive",
  REFUNDED: "outline",
};

const FULFILLMENT_LABEL: Record<PaymentFulfillmentStatus, string> = {
  DONE: "Granted",
  PENDING: "Pending",
  FAILED: "Failed",
};

const columns = [
  {
    id: "createdAt",
    header: "Date",
    cell: (row: PaymentRow) => (
      <span className="whitespace-nowrap">{formatDateTime(row.createdAt)}</span>
    ),
  },
  {
    id: "learner",
    header: "Learner",
    cell: (row: PaymentRow) =>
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
    id: "product",
    header: "Product",
    cell: (row: PaymentRow) => (
      <div>
        <div>{ONE_TIME_PRODUCT_LABELS[row.productType] ?? row.productType}</div>
        <div className="text-xs text-gray-500">{row.planKey}</div>
      </div>
    ),
  },
  {
    id: "amount",
    header: "Amount",
    cell: (row: PaymentRow) => (
      <div>
        <div>{formatInr(row.amount)}</div>
        {row.couponCode ? (
          <div className="text-xs text-gray-500">{row.couponCode}</div>
        ) : null}
      </div>
    ),
  },
  {
    id: "status",
    header: "Payment",
    cell: (row: PaymentRow) => (
      <Badge variant={PAYMENT_STATUS_VARIANT[row.status] ?? "outline"}>
        {row.status}
      </Badge>
    ),
  },
  {
    id: "fulfillmentStatus",
    header: "Access",
    cell: (row: PaymentRow) =>
      row.fulfillmentStatus ? (
        <div>
          <Badge
            variant={
              row.fulfillmentStatus === "FAILED" ? "destructive" : "secondary"
            }
          >
            {FULFILLMENT_LABEL[row.fulfillmentStatus]}
          </Badge>
          {row.fulfillmentError ? (
            <div className="mt-1 max-w-xs text-xs text-red-600">
              {row.fulfillmentError}
            </div>
          ) : null}
        </div>
      ) : (
        <span className="text-gray-400">-</span>
      ),
  },
  {
    id: "orderId",
    header: "Order id",
    cell: (row: PaymentRow) => (
      <span className="font-mono text-xs">{row.orderId}</span>
    ),
  },
];

const PaymentsTab = () => {
  const [productType, setProductType] = useState<string>(ALL);
  const [status, setStatus] = useState<string>(ALL);
  const [fulfillmentStatus, setFulfillmentStatus] = useState<string>(ALL);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = usePayments({
    productType:
      productType === ALL ? undefined : (productType as OneTimeProductType),
    status: status === ALL ? undefined : (status as PaymentStatus),
    fulfillmentStatus:
      fulfillmentStatus === ALL
        ? undefined
        : (fulfillmentStatus as PaymentFulfillmentStatus),
    q: search || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const total = data?.total ?? 0;

  const onFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearch(searchDraft.trim());
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={onSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Email or order id"
              maxLength={100}
              className="w-64 pl-10"
            />
          </div>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <Select value={productType} onValueChange={onFilter(setProductType)}>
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

        <Select value={status} onValueChange={onFilter(setStatus)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Any payment status</SelectItem>
            {Object.keys(PAYMENT_STATUS_VARIANT).map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={fulfillmentStatus}
          onValueChange={onFilter(setFulfillmentStatus)}
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Any access status</SelectItem>
            {Object.entries(FULFILLMENT_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                Access {label.toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isError ? (
        <div className="flex items-center gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load payments.
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <p className="text-sm text-gray-500">
          {total} {total === 1 ? "order" : "orders"}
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
    </div>
  );
};

export default PaymentsTab;
