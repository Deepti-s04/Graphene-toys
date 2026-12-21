import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Banknote, Check, Clock, CreditCard, MapPin, PackageCheck, XCircle } from "lucide-react";

import { AutoRefresh } from "@/components/checkout/auto-refresh";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { prisma } from "@/lib/prisma";
import { formatInr } from "@/lib/money";
import { giftItemLabel, readGiftPackSnapshot } from "@/modules/checkout/gift-pack";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/authz";

export const metadata: Metadata = {
  title: "Order placed · Graphene Toys",
  robots: { index: false, follow: false },
};

// /checkout/success?order=GT…: confirmation for the signed-in owner of the order only.
// Private, read per request (RFC §11.1). While an online payment is still settling the
// page refreshes itself until the webhook or verify call confirms it.

export default function CheckoutSuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-surface text-on-surface">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-page-margin-mobile pt-gutter-lg pb-section md:px-page-margin">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface-container" />}>
            <Confirmation searchParams={searchParams} />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

const METHOD_LABEL: Record<string, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  emi: "EMI",
};

type AddressSnapshot = {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
};

async function Confirmation({ searchParams }: { searchParams: PageProps<"/checkout/success">["searchParams"] }) {
  const raw = (await searchParams).order;
  const orderNumber = typeof raw === "string" && /^GT\d{6}-[A-Z0-9]{6}$/.test(raw) ? raw : null;
  if (!orderNumber) notFound();

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/checkout/success?order=${orderNumber}`)}`);

  const order = await prisma.order.findFirst({
    where: { orderNumber, userId: session.user.id },
    include: {
      items: { orderBy: { createdAt: "asc" } },
      paymentAttempts: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const address = order.deliveryAddressSnapshot as AddressSnapshot;
  const captured = order.paymentAttempts.find((attempt) => attempt.status === "CAPTURED");
  const isCod = order.paymentMethod === "COD";
  const gift = readGiftPackSnapshot(order.giftPackSnapshot);
  const dueOnDelivery = isCod ? order.totalPaise - order.advancePaise : 0;
  const paid = isCod && order.advancePaise === 0 ? null : captured;
  const confirmed = !["PENDING_PAYMENT", "CANCELLED"].includes(order.status);
  const pending = order.status === "PENDING_PAYMENT";
  const refundDue = order.status === "CANCELLED" && Boolean(captured);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex flex-col gap-gutter-xl">
      {pending && <AutoRefresh />}

      <section className="flex animate-pop-in flex-col items-center gap-gutter-md rounded-xl bg-surface-container-low px-gutter-lg py-gutter-xl text-center">
        <span
          className={cn(
            "relative flex size-20 items-center justify-center rounded-full text-white",
            confirmed ? "bg-tertiary" : pending ? "bg-amber-500" : "bg-on-surface-variant",
          )}
        >
          {confirmed && (
            <span aria-hidden="true" className="absolute inset-0 animate-ping rounded-full bg-tertiary/40 [animation-iteration-count:2] motion-reduce:hidden" />
          )}
          {confirmed ? (
            <Check className="relative size-10" strokeWidth={3} aria-hidden="true" />
          ) : pending ? (
            <Clock className="size-10 animate-spin-slow" aria-hidden="true" />
          ) : (
            <XCircle className="size-10" aria-hidden="true" />
          )}
        </span>
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="type-headline-lg text-balance text-on-surface">
            {confirmed
              ? "Thank you! Your order is confirmed."
              : pending
                ? "We're confirming your payment…"
                : refundDue
                  ? "Your payment went through, but the toys sold out"
                  : "This order was cancelled"}
          </h1>
          <p className="max-w-xl type-body-lg text-pretty text-on-surface-variant">
            {confirmed
              ? isCod
                ? `Keep ${formatInr(dueOnDelivery)} ready to pay when your toys arrive. We'll let you know when it ships.`
                : "We've received your payment. We'll let you know when your toys ship."
              : pending
                ? "This usually takes a few seconds. This page updates by itself; no need to pay again."
                : refundDue
                  ? "We're sorry. We'll refund the full amount to your original payment method within 5–7 working days."
                  : "The payment wasn't completed in time, so nothing was charged and the toys were released."}
          </p>
        </div>
        <p className="rounded-full bg-surface-container-lowest px-4 py-1.5 type-mono-md text-on-surface shadow-sm">
          Order {order.orderNumber}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <InfoCard icon={MapPin} title="Delivering to">
          <p className="type-title-md text-on-surface">{address.fullName}</p>
          <p className="type-body-md text-on-surface-variant">
            {[address.line1, address.line2, address.landmark].filter(Boolean).join(", ")}
          </p>
          <p className="type-body-md text-on-surface-variant">
            {address.city}, {address.state} {address.pincode}
          </p>
          <p className="type-label-sm text-on-surface-variant tabular-nums">+91 {address.phone}</p>
        </InfoCard>
        <InfoCard icon={order.paymentMethod === "COD" ? Banknote : CreditCard} title="Payment">
          <p className="type-title-md text-on-surface">
            {isCod
              ? order.advancePaise > 0
                ? `Cash on Delivery · ${formatInr(order.advancePaise)} paid`
                : "Cash on Delivery"
              : `${METHOD_LABEL[paid?.method ?? ""] ?? "Online"}${paid ? " · Paid" : ""}`}
          </p>
          <p className="type-body-md text-on-surface-variant">
            {isCod
              ? order.advancePaise > 0
                ? `${formatInr(dueOnDelivery)} to pay when your toys arrive.`
                : "Pay when your toys arrive."
              : paid ? "Processed securely by Razorpay." : "Awaiting confirmation from Razorpay."}
          </p>
        </InfoCard>
      </div>

      <section aria-labelledby="order-items" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
        <h2 id="order-items" className="flex items-center gap-2 type-title-lg text-on-surface">
          <PackageCheck className="size-5 text-primary" aria-hidden="true" />
          {itemCount === 1 ? "1 item" : `${itemCount} items`}
        </h2>
        <ul className="flex flex-col divide-y divide-outline-variant">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-gutter-sm py-2.5">
              <span className="min-w-0">
                <span className="type-body-md text-on-surface">{item.productNameSnapshot}</span>
                {item.variantNameSnapshot && (
                  <span className="type-label-sm text-on-surface-variant"> · {item.variantNameSnapshot}</span>
                )}
                <span className="type-label-sm text-on-surface-variant tabular-nums"> × {item.quantity}</span>
              </span>
              <span className="shrink-0 type-label-lg text-on-surface tabular-nums">{formatInr(item.lineTotalPaise)}</span>
            </li>
          ))}
        </ul>
        {gift && gift.items.length > 0 && (
          <div className="rounded-md bg-surface-container-low p-gutter-sm">
            <p className="type-label-lg text-on-surface">Packed as a gift</p>
            <p className="type-body-md text-on-surface-variant">{gift.items.map((item) => giftItemLabel(item)).join(" · ")}</p>
            {gift.message && <p className="mt-1 type-body-md text-on-surface">“{gift.message}”</p>}
          </div>
        )}
        <dl className="flex flex-col gap-1.5 border-t border-outline-variant pt-gutter-sm type-body-md">
          <Row label="Items" value={formatInr(order.subtotalPaise)} />
          {order.discountPaise > 0 && <Row label={`Coupon${order.couponCodeSnapshot ? ` (${order.couponCodeSnapshot})` : ""}`} value={`−${formatInr(order.discountPaise)}`} />}
          <Row label="Shipping" value={order.shippingPaise === 0 ? "Free" : formatInr(order.shippingPaise)} />
          {order.giftPackPaise > 0 && <Row label="Gift pack" value={formatInr(order.giftPackPaise)} />}
          {order.codFeePaise > 0 && <Row label="Cash on Delivery fee" value={formatInr(order.codFeePaise)} />}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="type-title-md text-on-surface">Total</dt>
            <dd className="type-headline-md text-on-surface tabular-nums">{formatInr(order.totalPaise)}</dd>
          </div>
          {isCod && order.advancePaise > 0 && (
            <>
              <Row label="Paid online" value={formatInr(order.advancePaise)} />
              <Row label="Pay on delivery" value={formatInr(dueOnDelivery)} />
            </>
          )}
        </dl>
      </section>

      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:justify-center">
        <Link
          href="/shop"
          className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-8 type-label-lg text-on-primary motion-state-change hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md active:scale-95"
        >
          Continue shopping
        </Link>
        <Link
          href="/account"
          className="inline-flex h-12 items-center justify-center rounded-full border border-outline px-8 type-label-lg text-on-surface motion-state-change hover:bg-surface-container active:scale-95"
        >
          View my orders
        </Link>
      </div>
    </div>
  );
}

function InfoCard({ icon: Icon, title, children }: { icon: typeof MapPin; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <h2 className="mb-1 flex items-center gap-2 type-label-lg text-on-surface-variant">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="text-on-surface tabular-nums">{value}</dd>
    </div>
  );
}
