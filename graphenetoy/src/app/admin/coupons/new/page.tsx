import { Suspense } from "react";

import { CouponForm, type CouponFormValues } from "@/components/admin/coupon-form";
import { PageHeader } from "@/components/admin/ui";
import { defaultCouponStart } from "@/modules/admin/coupon-schema";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "New coupon" };

export default function NewCouponPage() {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading…</p>}>
      <NewCoupon />
    </Suspense>
  );
}

async function NewCoupon() {
  await requireAdmin();
  const initial: CouponFormValues = {
    code: "",
    title: "",
    description: "",
    type: "PERCENT",
    value: "10",
    maxDiscount: "",
    minSubtotal: "0",
    startsAt: defaultCouponStart(),
    expiresAt: "",
    usageLimit: "",
    perUserLimit: "1",
    firstOrderOnly: false,
    isListed: true,
    isActive: true,
  };
  return (
    <>
      <PageHeader title="New coupon" description="Shoppers type the code in their bag, or tap it in the offers list." />
      <CouponForm initial={initial} />
    </>
  );
}
