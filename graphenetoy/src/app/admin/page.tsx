import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, PackageCheck, Star, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, Card, OrderBadge, PageHeader, dateTime } from "@/components/admin/ui";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getDashboard } from "@/modules/admin/dashboard";
import { STATUS_LABEL } from "@/modules/admin/orders";
import { requireAdmin } from "@/server/authz";

export default function AdminHome() {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading the dashboard…</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await requireAdmin();
  const d = await getDashboard();
  const max = Math.max(1, ...d.series.map((s) => s.revenue));
  const change = d.week.change;

  return (
    <>
      <PageHeader title="Dashboard" description="How the store is doing. Sales exclude cancelled and unpaid orders." />

      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        <Stat label="Sales today" value={formatInr(d.today.revenue)} note={`${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`} />
        <Stat
          label="Last 7 days"
          value={formatInr(d.week.revenue)}
          note={
            change === null ? (
              `${d.week.orders} orders`
            ) : (
              <span className={cn("inline-flex items-center gap-0.5", change >= 0 ? "text-emerald-700" : "text-secondary")}>
                {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />}
                {Math.abs(change)}% vs the week before
              </span>
            )
          }
        />
        <Stat label="Last 30 days" value={formatInr(d.month.revenue)} note={`${d.month.orders} orders`} />
        <Stat label="Average order" value={formatInr(d.aov)} note="last 30 days" />
      </div>

      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3">
        <Card title="Sales, last 14 days" className="lg:col-span-2">
          <div className="flex h-44 items-end gap-1.5" role="img" aria-label={`Daily sales for the last 14 days. Highest day ${formatInr(max)}.`}>
            {d.series.map((day) => (
              <div key={day.key} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className={cn("w-full rounded-t-sm bg-primary/80 motion-state-change group-hover:bg-primary", day.revenue === 0 && "bg-surface-container-high")}
                  style={{ height: `${Math.max(day.revenue === 0 ? 2 : 6, (day.revenue / max) * 100)}%` }}
                />
                <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 rounded-md bg-inverse-surface px-2 py-1 type-label-sm whitespace-nowrap text-inverse-on-surface group-hover:block">
                  {day.label}: {formatInr(day.revenue)} · {day.orders}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between type-label-sm text-on-surface-variant">
            <span>{d.series[0].label}</span>
            <span>{d.series[d.series.length - 1].label}</span>
          </div>
        </Card>

        <Card title="Needs attention">
          <ul className="flex flex-col gap-3">
            <Attention href="/admin/orders?status=CONFIRMED" icon={PackageCheck} label="Orders to start packing" count={d.toPack} />
            <Attention href="/admin/orders?status=READY_TO_SHIP" icon={PackageCheck} label="Ready to ship" count={d.toShip} />
            <Attention href="/admin/inventory?filter=out" icon={AlertTriangle} label="Sold-out toys on sale" count={d.outOfStock} bad />
            <Attention href="/admin/inventory?filter=low" icon={Boxes} label={`Low stock (${d.lowStockThreshold} or fewer)`} count={d.lowStock.length} />
            <Attention href="/admin/reviews" icon={Star} label="New reviews this week" count={d.newReviews} />
            <Attention href="/admin/orders" icon={Users} label="New customers (30 days)" count={d.newCustomers} />
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3">
        <Card title="Recent orders" className="lg:col-span-2" action={<Link href="/admin/orders" className="type-label-lg text-primary hover:underline">View all</Link>}>
          {d.recent.length === 0 ? (
            <p className="type-body-md text-on-surface-variant">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {d.recent.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <Link href={`/admin/orders/${o.id}`} className="type-label-lg text-primary hover:underline">
                    #{o.orderNumber}
                  </Link>
                  <span className="min-w-0 flex-1 truncate type-body-md text-on-surface">{o.user.name}</span>
                  <span className="type-label-sm text-on-surface-variant">{dateTime(o.createdAt)}</span>
                  <Badge>{o.paymentMethod === "COD" ? "COD" : "Online"}</Badge>
                  <OrderBadge status={o.status} label={STATUS_LABEL[o.status]} />
                  <span className="w-20 text-right type-label-lg tabular-nums">{formatInr(o.totalPaise)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-gutter-md">
          <Card title="Best sellers, 30 days">
            {d.topItems.length === 0 ? (
              <p className="type-body-md text-on-surface-variant">No sales yet.</p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {d.topItems.map((item, i) => (
                  <li key={item.name} className="flex items-center gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-container type-label-sm">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate type-body-md">{item.name}</span>
                    <span className="type-label-sm text-on-surface-variant tabular-nums">{item.units} sold</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Payment mix, 30 days">
            <div className="flex gap-6">
              <Mix label="Online" n={d.methodSplit.ONLINE ?? 0} />
              <Mix label="Cash on delivery" n={d.methodSplit.COD ?? 0} />
            </div>
          </Card>
        </div>
      </div>

      {d.lowStock.length > 0 && (
        <Card title="Running low" action={<Link href="/admin/inventory?filter=low" className="type-label-lg text-primary hover:underline">Manage stock</Link>}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {d.lowStock.map((row) => (
              <li key={row.variantId} className="flex items-center justify-between gap-3 rounded-lg bg-surface-container-low px-3 py-2">
                <span className="min-w-0 truncate type-body-md">
                  {row.product}
                  {row.variant ? ` · ${row.variant}` : ""}
                </span>
                <Badge tone="warn">{row.sellable} left</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
      <span className="type-label-sm text-on-surface-variant">{label}</span>
      <span className="type-headline-md tabular-nums text-on-surface">{value}</span>
      <span className="type-label-sm text-on-surface-variant">{note}</span>
    </div>
  );
}

function Attention({ href, icon: Icon, label, count, bad }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; count: number; bad?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 rounded-lg px-2 py-1.5 motion-state-change hover:bg-surface-container-low">
        <Icon className="size-4 text-on-surface-variant" aria-hidden="true" />
        <span className="flex-1 type-body-md">{label}</span>
        <span className={cn("min-w-7 rounded-full px-2 py-0.5 text-center type-label-sm tabular-nums", count > 0 && bad ? "bg-rose-100 text-rose-900" : count > 0 ? "bg-sky-100 text-sky-900" : "bg-surface-container text-on-surface-variant")}>{count}</span>
      </Link>
    </li>
  );
}

function Mix({ label, n }: { label: string; n: number }) {
  return (
    <div className="flex flex-col">
      <span className="type-headline-md tabular-nums">{n}</span>
      <span className="type-label-sm text-on-surface-variant">{label}</span>
    </div>
  );
}
