import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CouponForm, type CouponFormValues } from "@/components/admin/coupon-form";
import { Badge, Card, PageHeader, dateTime } from "@/components/admin/ui";
import { formatInr } from "@/lib/money";
import { dateToIst } from "@/modules/admin/coupon-schema";
import { couponState, getCoupon, recentRedemptions } from "@/modules/admin/coupons";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Edit coupon" };

export default function EditCouponPage({ params }: PageProps<"/admin/coupons/[id]">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading…</p>}>
      <EditCoupon params={params} />
    </Suspense>
  );
}

async function EditCoupon({ params }: { params: PageProps<"/admin/coupons/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const coupon = await getCoupon(id);
  if (!coupon) notFound();
  const uses = await recentRedemptions(coupon.id);
  const percent = coupon.type === "PERCENT";
  const initial: CouponFormValues = {
    id: coupon.id,
    code: coupon.code,
    title: coupon.title,
    description: coupon.description ?? "",
    type: coupon.type,
    value: percent ? String(coupon.value) : String(coupon.value / 100),
    maxDiscount: coupon.maxDiscountPaise != null ? String(coupon.maxDiscountPaise / 100) : "",
    minSubtotal: String(coupon.minSubtotalPaise / 100),
    startsAt: dateToIst(coupon.startsAt),
    expiresAt: dateToIst(coupon.expiresAt),
    usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : "",
    perUserLimit: String(coupon.perUserLimit),
    firstOrderOnly: coupon.firstOrderOnly,
    isListed: coupon.isListed,
    isActive: coupon.isActive,
  };
  return (
    <>
      <PageHeader title={coupon.code} description={`${coupon.title} · ${couponState(coupon)}`} />
      <CouponForm initial={initial} used={coupon.usedCount} />
      <Card title="Recent uses">
        {uses.length === 0 ? (
          <p className="type-body-md text-on-surface-variant">Nobody has used this code yet.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {uses.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <span className="w-24 type-label-lg tabular-nums">{formatInr(u.discountPaise)}</span>
                <span className="min-w-0 flex-1 truncate type-body-md">
                  {u.user.name} · {u.order.orderNumber}
                </span>
                {u.status === "RELEASED" && <Badge tone="neutral">given back</Badge>}
                <span className="type-label-sm text-on-surface-variant">{dateTime(u.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
