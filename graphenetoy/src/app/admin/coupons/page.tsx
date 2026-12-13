import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { CouponActiveButton } from "@/components/admin/coupon-active-button";
import { Badge, EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, Table, buttonClass, dateTime, qs, td } from "@/components/admin/ui";
import { formatInr } from "@/lib/money";
import { couponState, listCoupons, type CouponFilter } from "@/modules/admin/coupons";
import { pageParam } from "@/modules/admin/guard";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Coupons" };

export default function CouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading coupons…</p>}>
      <Coupons searchParams={searchParams} />
    </Suspense>
  );
}

async function Coupons({ searchParams }: { searchParams: PageProps<"/admin/coupons">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const f = one(raw.filter);
  const filter = (["live", "paused", "expired"].includes(f ?? "") ? f : "all") as CouponFilter;
  const q = one(raw.q)?.slice(0, 80);
  const page = pageParam(one(raw.page));
  const { rows, total, pages, counts } = await listCoupons({ q, filter, page });

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Discount codes shoppers can apply at checkout. Listed ones also show on the account page."
        actions={
          <Link href="/admin/coupons/new" className={buttonClass.primary}>
            <Plus className="size-4" aria-hidden="true" /> New coupon
          </Link>
        }
      />
      <FilterTabs
        tabs={[
          { href: `/admin/coupons${qs({ q })}`, label: "All", active: filter === "all", count: counts.all },
          { href: `/admin/coupons${qs({ filter: "live", q })}`, label: "Live", active: filter === "live", count: counts.live },
          { href: `/admin/coupons${qs({ filter: "paused", q })}`, label: "Paused", active: filter === "paused", count: counts.paused },
          { href: `/admin/coupons${qs({ filter: "expired", q })}`, label: "Expired", active: filter === "expired", count: counts.expired },
        ]}
      />
      <SearchBar action="/admin/coupons" q={q} placeholder="Code or title" keep={{ filter: filter === "all" ? undefined : filter }} />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No coupons here">Create one with the button above.</EmptyState>
        </div>
      ) : (
        <Table head={["Code", "Offer", "Used", "Given away", "Valid", "Status", ""]}>
          {rows.map((c) => {
            const state = couponState(c);
            return (
              <tr key={c.id} className="motion-state-change hover:bg-surface-container-low">
                <td className={td}>
                  <Link href={`/admin/coupons/${c.id}`} className="type-label-lg tracking-wide hover:text-primary hover:underline">
                    {c.code}
                  </Link>
                  <span className="block type-label-sm text-on-surface-variant">{c.title}</span>
                </td>
                <td className={td}>
                  {c.type === "PERCENT" ? `${c.value}% off${c.maxDiscountPaise ? `, up to ${formatInr(c.maxDiscountPaise)}` : ""}` : `${formatInr(c.value)} off`}
                  {c.minSubtotalPaise > 0 && <span className="block type-label-sm text-on-surface-variant">Min {formatInr(c.minSubtotalPaise)}</span>}
                  {c.firstOrderOnly && <span className="block type-label-sm text-on-surface-variant">First order only</span>}
                </td>
                <td className={`${td} tabular-nums`}>
                  {c.usedCount}
                  {c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
                </td>
                <td className={`${td} tabular-nums`}>{formatInr(c.givenPaise)}</td>
                <td className={`${td} type-label-sm`}>
                  {dateTime(c.startsAt)}
                  <span className="block text-on-surface-variant">{c.expiresAt ? `to ${dateTime(c.expiresAt)}` : "no end date"}</span>
                </td>
                <td className={td}>
                  <Badge tone={state === "live" ? "good" : state === "scheduled" ? "info" : state === "paused" ? "warn" : "neutral"}>{state}</Badge>
                  {!c.isListed && <span className="block type-label-sm text-on-surface-variant">unlisted</span>}
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/admin/coupons/${c.id}`} className={buttonClass.secondary}>
                      Edit
                    </Link>
                    <CouponActiveButton couponId={c.id} isActive={c.isActive} />
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination page={page} pages={pages} href={(n) => `/admin/coupons${qs({ filter, q, page: n })}`} />
      <p className="type-label-sm text-on-surface-variant">{total} coupon{total === 1 ? "" : "s"} in this view.</p>
    </>
  );
}
