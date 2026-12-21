import Link from "next/link";
import { Suspense } from "react";

import { PickupCard } from "@/components/admin/pickup-card";
import { Badge, Card, EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, Table, dateTime, qs, td } from "@/components/admin/ui";
import { formatInr } from "@/lib/money";
import { listShipments, type ShipmentTab } from "@/modules/admin/shipments";
import { pageParam } from "@/modules/admin/guard";
import { tomorrowInIndia } from "@/modules/shipping/pickup";
import { isDryRun } from "@/modules/shipping/service";
import { STATUS_LABEL } from "@/modules/shipping/tracking-map";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Shipments" };

const TABS: { key: ShipmentTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pickup", label: "Needs pickup" },
  { key: "moving", label: "On the way" },
  { key: "problems", label: "Problems" },
  { key: "delivered", label: "Delivered" },
];

const tone = (status: string) =>
  status === "DELIVERED" ? "good" : ["DELIVERY_ATTEMPTED", "NDR", "EXCEPTION", "RTO_INITIATED", "RTO_IN_TRANSIT", "RTO_DELIVERED"].includes(status) ? "bad" : status === "MANIFESTED" ? "warn" : "info";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default function ShipmentsPage({ searchParams }: PageProps<"/admin/shipments">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading shipments…</p>}>
      <Shipments searchParams={searchParams} />
    </Suspense>
  );
}

async function Shipments({ searchParams }: { searchParams: PageProps<"/admin/shipments">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const t = one(raw.tab);
  const tab = (TABS.some((x) => x.key === t) ? t : "all") as ShipmentTab;
  const q = one(raw.q)?.slice(0, 60);
  const page = pageParam(one(raw.page));
  const { rows, total, pages, counts } = await listShipments({ tab, page, q });


  return (
    <>
      <PageHeader title="Shipments" description="Parcels booked with Delhivery: pickup, where each one is now, and problems to look at. Tracking refreshes every 15 minutes." />
      <Card title="Pickup">
        <PickupCard awaiting={counts.pickup} dryRun={isDryRun()} defaultDate={tomorrowInIndia()} defaultTime="11:00" />
      </Card>

      <FilterTabs
        tabs={TABS.map((x) => ({
          href: `/admin/shipments${qs({ tab: x.key, q })}`,
          label: x.label,
          active: tab === x.key,
          count: counts[x.key],
        }))}
      />
      <SearchBar action="/admin/shipments" q={q} placeholder="Order number or tracking number" keep={{ tab: tab === "all" ? undefined : tab }} />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No shipments here">Shipments appear once an order is confirmed and booked with Delhivery.</EmptyState>
        </div>
      ) : (
        <Table head={["Order", "Tracking no.", "Status", "Where it is", "Expected", "COD to collect"]}>
          {rows.map((s) => {
            const a = (s.order.deliveryAddressSnapshot ?? {}) as { city?: string; pincode?: string };
            const cod = s.order.paymentMethod === "COD" ? Math.max(0, s.order.totalPaise - s.order.advancePaise) : 0;
            return (
              <tr key={s.id}>
                <td className={td}>
                  <Link href={`/admin/orders/${s.order.id}`} className="type-label-lg text-primary hover:underline">
                    #{s.order.orderNumber}
                  </Link>
                  <span className="block type-label-sm text-on-surface-variant">
                    {s.order.user.name} · {a.city} {a.pincode}
                  </span>
                </td>
                <td className={`${td} type-label-sm`}>{s.awbNumber}</td>
                <td className={td}>
                  <Badge tone={tone(s.status)}>{STATUS_LABEL[s.status]}</Badge>
                </td>
                <td className={td}>
                  {s.lastLocation ?? <span className="text-on-surface-variant">—</span>}
                  {s.lastEventAt && <span className="block type-label-sm text-on-surface-variant">{dateTime(s.lastEventAt)}</span>}
                </td>
                <td className={`${td} whitespace-nowrap`}>{s.expectedDeliveryAt ? day.format(s.expectedDeliveryAt) : "—"}</td>
                <td className={`${td} tabular-nums`}>{cod > 0 ? formatInr(cod) : "Prepaid"}</td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination page={page} pages={pages} href={(n) => `/admin/shipments${qs({ tab, q, page: n })}`} />
      <p className="type-label-sm text-on-surface-variant">{total} shipment{total === 1 ? "" : "s"} in this view.</p>
    </>
  );
}
