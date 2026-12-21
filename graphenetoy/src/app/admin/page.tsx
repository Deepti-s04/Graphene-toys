import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, CalendarDays, IndianRupee, PackageCheck, ShoppingBag, Star, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { SalesChart } from "@/components/admin/sales-chart";
import { Badge, Card, OrderBadge, PageHeader, dateTime, td } from "@/components/admin/ui";
import { Card as ShadCard } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getDashboard } from "@/modules/admin/dashboard";
import { STATUS_LABEL } from "@/modules/admin/orders";
import { requireAdmin } from "@/server/authz";

export default function AdminHome() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the dashboard" className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

async function Dashboard() {
  await requireAdmin();
  const d = await getDashboard();
  const change = d.week.change;
  const topMax = Math.max(1, ...d.topItems.map((i) => i.units));

  return (
    <>
      <PageHeader title="Dashboard" description="How the store is doing. Sales exclude cancelled and unpaid orders." />

      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        <Stat icon={IndianRupee} label="Sales today" value={formatInr(d.today.revenue)} note={`${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`} />
        <Stat
          icon={CalendarDays}
          label="Last 7 days"
          value={formatInr(d.week.revenue)}
          note={
            change === null ? (
              `${d.week.orders} orders`
            ) : (
              <span className={cn("inline-flex items-center gap-0.5 font-medium", change >= 0 ? "text-emerald-700" : "text-secondary")}>
                {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />}
                {Math.abs(change)}% vs the week before
              </span>
            )
          }
        />
        <Stat icon={TrendingUp} label="Last 30 days" value={formatInr(d.month.revenue)} note={`${d.month.orders} orders`} />
        <Stat icon={ShoppingBag} label="Average order" value={formatInr(d.aov)} note="last 30 days" />
      </div>

      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3">
        <Card title="Sales, last 14 days" className="lg:col-span-2">
          <SalesChart days={d.series} />
        </Card>

        <Card title="Needs attention">
          <ul className="flex flex-col gap-1">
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
        <ShadCard className="gap-0 py-0 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
            <h2 className="type-title-md">Recent orders</h2>
            <Link href="/admin/orders" className="type-label-lg text-primary hover:underline">
              View all
            </Link>
          </div>
          {d.recent.length === 0 ? (
            <EmptyHint icon={ShoppingBag} title="No orders yet" text="New orders will show up here as soon as customers check out." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {["Order", "Customer", "Placed", "Payment", "Status", "Total"].map((h, i) => (
                    <TableHead key={h} className={cn("h-10 px-4 type-label-sm font-semibold tracking-wide text-muted-foreground uppercase", i === 5 && "text-right")}>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.recent.map((o) => (
                  <TableRow key={o.id}>
                    <td className={td}>
                      <Link href={`/admin/orders/${o.id}`} className="type-label-lg text-primary hover:underline">
                        #{o.orderNumber}
                      </Link>
                    </td>
                    <td className={`${td} max-w-40 truncate`}>{o.user.name}</td>
                    <td className={`${td} whitespace-nowrap type-label-sm text-muted-foreground`}>{dateTime(o.createdAt)}</td>
                    <td className={td}>
                      <Badge>{o.paymentMethod === "COD" ? "COD" : "Online"}</Badge>
                    </td>
                    <td className={td}>
                      <OrderBadge status={o.status} label={STATUS_LABEL[o.status]} />
                    </td>
                    <td className={`${td} text-right type-label-lg tabular-nums`}>{formatInr(o.totalPaise)}</td>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </ShadCard>

        <div className="flex flex-col gap-gutter-md">
          <Card title="Best sellers, 30 days">
            {d.topItems.length === 0 ? (
              <EmptyHint icon={Star} title="No sales yet" text="Your top toys will appear here." compact />
            ) : (
              <ol className="flex flex-col gap-3.5">
                {d.topItems.map((item, i) => (
                  <li key={item.name} className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted type-label-sm">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate type-body-md">{item.name}</span>
                      <span className="type-label-sm tabular-nums text-muted-foreground">{item.units} sold</span>
                    </div>
                    <div className="ml-9 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(6, (item.units / topMax) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Payment mix, 30 days">
            <PaymentMix online={d.methodSplit.ONLINE ?? 0} cod={d.methodSplit.COD ?? 0} />
          </Card>
        </div>
      </div>

      {d.lowStock.length > 0 && (
        <Card title="Running low" action={<Link href="/admin/inventory?filter=low" className="type-label-lg text-primary hover:underline">Manage stock</Link>}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {d.lowStock.map((row) => (
              <li key={row.variantId} className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2">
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

function Stat({ icon: Icon, label, value, note }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; note: React.ReactNode }) {
  return (
    <ShadCard className="gap-3 p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="type-label-lg text-muted-foreground">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <span className="type-headline-md tabular-nums text-foreground">{value}</span>
      <span className="type-label-sm text-muted-foreground">{note}</span>
    </ShadCard>
  );
}

function Attention({ href, icon: Icon, label, count, bad }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; count: number; bad?: boolean }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", count > 0 && bad ? "bg-rose-100 text-rose-900" : "bg-muted text-muted-foreground")}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="flex-1 type-body-md">{label}</span>
        <span className={cn("min-w-7 rounded-full px-2 py-0.5 text-center type-label-sm tabular-nums", count > 0 && bad ? "bg-rose-100 text-rose-900" : count > 0 ? "bg-sky-100 text-sky-900" : "bg-muted text-muted-foreground")}>{count}</span>
      </Link>
    </li>
  );
}

function PaymentMix({ online, cod }: { online: number; cod: number }) {
  const total = online + cod;
  const onlinePct = total === 0 ? 0 : Math.round((online / total) * 100);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${online} online, ${cod} cash on delivery`}>
        {total > 0 && (
          <>
            <div className="h-full bg-primary" style={{ width: `${onlinePct}%` }} />
            <div className="h-full bg-tertiary" style={{ width: `${100 - onlinePct}%` }} />
          </>
        )}
      </div>
      <div className="flex gap-8">
        <Mix label="Online" n={online} dot="bg-primary" />
        <Mix label="Cash on delivery" n={cod} dot="bg-tertiary" />
      </div>
    </div>
  );
}

function Mix({ label, n, dot }: { label: string; n: number; dot: string }) {
  return (
    <div className="flex flex-col">
      <span className="type-headline-md tabular-nums">{n}</span>
      <span className="inline-flex items-center gap-1.5 type-label-sm text-muted-foreground">
        <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
        {label}
      </span>
    </div>
  );
}

function EmptyHint({ icon: Icon, title, text, compact }: { icon: React.ComponentType<{ className?: string }>; title: string; text: string; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 text-center", compact ? "py-4" : "py-14")}>
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="type-label-lg text-foreground">{title}</p>
      <p className="max-w-xs type-label-sm text-muted-foreground">{text}</p>
    </div>
  );
}
