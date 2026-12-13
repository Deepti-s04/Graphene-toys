import Link from "next/link";
import { Suspense } from "react";

import { FilterBar } from "@/components/admin/filter-bar";
import { Badge, EmptyState, FilterTabs, OrderBadge, PageHeader, Pagination, SearchBar, Table, dateTime, qs, td } from "@/components/admin/ui";
import type { OrderStatus } from "@/generated/prisma/client";
import { formatInr } from "@/lib/money";
import { pageParam } from "@/modules/admin/guard";
import { STATUS_LABEL, listOrders, type OrderListQuery } from "@/modules/admin/orders";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Orders" };

const TABS: { key: OrderListQuery["status"]; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "CONFIRMED", label: "To pack" },
  { key: "PROCESSING", label: "Processing" },
  { key: "READY_TO_SHIP", label: "Ready to ship" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "CANCELLED", label: "Cancelled" },
  { key: "ABANDONED", label: "Unpaid" },
];

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading orders…</p>}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const statusRaw = one(raw.status);
  const status = (TABS.some((t) => t.key === statusRaw) ? statusRaw : "ALL") as NonNullable<OrderListQuery["status"]>;
  const q = one(raw.q)?.slice(0, 80);
  const page = pageParam(one(raw.page));
  const pay = one(raw.payment);
  const payment = (pay === "COD" || pay === "ONLINE" ? pay : undefined) as OrderListQuery["payment"];
  const per = one(raw.period);
  const period = (per === "today" || per === "7d" || per === "30d" ? per : undefined) as OrderListQuery["period"];
  const { rows, total, pages, byStatus } = await listOrders({ status, q, page, payment, period });
  const f = { q, payment, period };
  const href = (p: number) => `/admin/orders${qs({ ...f, status, page: p })}`;
  const placed = Object.entries(byStatus).filter(([s]) => s !== "PENDING_PAYMENT").reduce((n, [, c]) => n + (c ?? 0), 0);

  return (
    <>
      <PageHeader title="Orders" description={`${total} order${total === 1 ? "" : "s"} in this view`} />
      <FilterTabs
        tabs={TABS.map((t) => ({
          href: `/admin/orders${qs({ ...f, status: t.key })}`,
          label: t.label,
          active: status === t.key,
          count: t.key === "ALL" ? placed : t.key === "ABANDONED" ? byStatus.PENDING_PAYMENT ?? 0 : byStatus[t.key as OrderStatus] ?? 0,
        }))}
      />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <SearchBar action="/admin/orders" q={q} placeholder="Order number, customer name or email" keep={{ status: status === "ALL" ? undefined : status, payment, period }} />
        <FilterBar
          action="/admin/orders"
          keep={{ q, status: status === "ALL" ? undefined : status }}
          selects={[
            { name: "payment", label: "Payment", value: payment ?? "", options: [{ value: "", label: "Any" }, { value: "COD", label: "Cash on delivery" }, { value: "ONLINE", label: "Paid online" }] },
            { name: "period", label: "Placed", value: period ?? "", options: [{ value: "", label: "Any time" }, { value: "today", label: "Today" }, { value: "7d", label: "Last 7 days" }, { value: "30d", label: "Last 30 days" }] },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No orders here">Orders appear once a customer places one. Try another tab or search.</EmptyState>
        </div>
      ) : (
        <Table head={["Order", "Date", "Customer", "Payment", "Items", "Status", "Total"]}>
          {rows.map((o) => (
            <tr key={o.id} className="motion-state-change hover:bg-surface-container-low">
              <td className={td}>
                <Link href={`/admin/orders/${o.id}`} className="type-label-lg text-primary hover:underline">
                  #{o.orderNumber}
                </Link>
              </td>
              <td className={`${td} whitespace-nowrap`}>{dateTime(o.createdAt)}</td>
              <td className={td}>
                <span className="block">{o.user.name}</span>
                <span className="block type-label-sm text-on-surface-variant">{o.user.email}</span>
              </td>
              <td className={td}>
                <Badge>{o.paymentMethod === "COD" ? "COD" : "Online"}</Badge>
              </td>
              <td className={`${td} tabular-nums`}>{o._count.items}</td>
              <td className={td}>
                <OrderBadge status={o.status} label={STATUS_LABEL[o.status]} />
              </td>
              <td className={`${td} text-right tabular-nums`}>{formatInr(o.totalPaise)}</td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pages={pages} href={href} />
    </>
  );
}
