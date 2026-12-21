"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Blocks,
  Check,
  Gift,
  Info,
  LoaderCircle,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";

import { checkBag, type CheckBagResult } from "@/app/(store)/checkout/actions";
import { placeOrderAction, verifyPaymentAction } from "@/app/(store)/checkout/order-actions";
import { AddressDialog } from "@/components/checkout/address-form";
import { AddressSection, PaymentSection } from "@/components/checkout/checkout-sections";
import { CouponBox } from "@/components/checkout/coupon-box";
import { loadRazorpay, openRazorpay } from "@/components/checkout/razorpay";
import { useStorefront, type BagItem } from "@/components/storefront/storefront-provider";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { MAX_LINE_QTY } from "@/modules/catalog/constants";
import type { BagVariantDto } from "@/modules/catalog/types";
import type { AddressDto } from "@/modules/addresses/types";
import { COD_ADVANCE_PERCENT, FREE_SHIPPING_THRESHOLD_PAISE as FREE_SHIPPING_PAISE, RESERVATION_MINUTES, type PaymentChoice } from "@/modules/checkout/constants";
import { GiftPackSection } from "@/components/checkout/gift-pack-section";
import { giftBoxCount, giftPackPaise, toGiftPackInput, type GiftOption, type GiftPackDraft } from "@/modules/checkout/gift-pack";
import { priceOrder } from "@/modules/checkout/pricing";
import type { AppliedCoupon } from "@/modules/coupons/types";

// /checkout: delivery address → payment method → items → place order (ADR-016).
// The bag lives in the browser, but every price, stock level and total shown here comes
// from the server (checkBag → catalog service), re-read whenever the set of items
// changes (RFC §4.3). Placing the order prices it again on the server from the database;
// online payments open Razorpay Checkout and are confirmed by the server before the order
// counts as paid.

/** Signed-in shopper's details for checkout; null when signed out. */
export type CheckoutAccount = { name: string; phone: string | null; addresses: AddressDto[] } | null;

type Phase = "idle" | "placing" | "paying" | "verifying" | "done";

const PHASE_LABEL: Record<Exclude<Phase, "idle">, string> = {
  placing: "Placing your order…",
  paying: "Waiting for payment…",
  verifying: "Confirming payment…",
  done: "Order placed!",
};

type Quote = { key: string; result: CheckBagResult; notes: ReadonlyMap<string, string> };

type Row =
  | { kind: "live"; id: string; qty: number; live: BagVariantDto }
  | { kind: "unavailable"; id: string; qty: number; item: BagItem; reason: string }
  | { kind: "sample"; id: string; qty: number; item: BagItem }
  | { kind: "pending"; id: string; qty: number; item: BagItem };

export function CheckoutReview({
  account,
  mapsEnabled,
  onlinePaymentEnabled,
  giftOptions,
}: {
  account: CheckoutAccount;
  mapsEnabled: boolean;
  onlinePaymentEnabled: boolean;
  /** Gift packing choices with live prices and stock; empty hides the section. */
  giftOptions: GiftOption[];
}) {
  const router = useRouter();
  const { bag, bagReady, toys, changeQty, syncBagItems } = useStorefront();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [addresses, setAddresses] = useState<AddressDto[]>(account?.addresses ?? []);
  const [addressId, setAddressId] = useState<string | null>(
    () => (account?.addresses.find((a) => a.isDefault) ?? account?.addresses[0])?.id ?? null,
  );
  const [payment, setPayment] = useState<PaymentChoice>(onlinePaymentEnabled ? "UPI" : "COD");
  const [dialog, setDialog] = useState<{ address?: AddressDto } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [giftPack, setGiftPack] = useState<GiftPackDraft | null>(null);
  // Same key for retries of the same checkout, so the server returns the same order.
  const attemptKey = useRef<string | null>(null);

  const isSample = (id: string) => toys.some((toy) => toy.id === id);
  const catalogIds = bag.map((line) => line.toy.id).filter((id) => !isSample(id));
  const key = [...catalogIds].sort().join(",");

  // Runs when fresh server data arrives: note price changes, cap quantities to live
  // stock, and store the live details so the bag drawer shows them too.
  const applyQuote = useEffectEvent((forKey: string, result: CheckBagResult) => {
    const notes = new Map<string, string>();
    if (result.ok) {
      for (const live of result.lines) {
        const line = bag.find((l) => l.toy.id === live.variantId);
        if (!line) continue;
        const was = line.toy.pricePaise;
        if (was !== live.price.pricePaise) {
          notes.set(
            live.variantId,
            `Price ${live.price.pricePaise > was ? "went up" : "dropped"} from ${formatInr(was)} since you added it`,
          );
        }
        if (live.maxQty > 0 && line.qty > live.maxQty) {
          notes.set(
            live.variantId,
            live.maxQty === MAX_LINE_QTY
              ? `You can order up to ${MAX_LINE_QTY} of each toy, so we lowered the quantity`
              : `Only ${live.maxQty} in stock, so we lowered the quantity`,
          );
          changeQty(live.variantId, live.maxQty - line.qty);
        }
      }
      syncBagItems(
        result.lines.map((live) => ({
          id: live.variantId,
          name: live.optionLabel ? `${live.productName} (${live.optionLabel})` : live.productName,
          pricePaise: live.price.pricePaise,
          image: live.image?.url ?? null,
          maxQty: live.maxQty > 0 ? live.maxQty : undefined,
        })),
      );
    }
    setQuote({ key: forKey, result, notes });
  });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    checkBag(key.split(",")).then(
      (result) => {
        if (!cancelled) applyQuote(key, result);
      },
      () => {
        if (!cancelled) applyQuote(key, { ok: false, message: "We couldn't check prices right now. Refresh to try again." });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!bagReady) return <ReviewSkeleton />;
  if (phase === "done") return <PlacedNotice />;
  if (bag.length === 0) return <EmptyBag />;

  const fresh = quote?.key === key;
  const liveById = new Map(quote?.result.ok ? quote.result.lines.map((line) => [line.variantId, line]) : []);
  const failed = fresh && quote && !quote.result.ok ? quote.result.message : null;

  const rows: Row[] = bag.map(({ toy, qty }) => {
    if (isSample(toy.id)) return { kind: "sample", id: toy.id, qty, item: toy };
    const live = liveById.get(toy.id);
    if (live && live.availability.status === "out_of_stock") {
      return { kind: "unavailable", id: toy.id, qty, item: toy, reason: "Sold out" };
    }
    if (live) return { kind: "live", id: toy.id, qty, live };
    if (fresh && quote?.result.ok) {
      return { kind: "unavailable", id: toy.id, qty, item: toy, reason: "No longer available" };
    }
    return { kind: "pending", id: toy.id, qty, item: toy };
  });

  const buyable = rows.filter((row): row is Extract<Row, { kind: "live" }> => row.kind === "live");
  const itemCount = buyable.reduce((sum, row) => sum + row.qty, 0);
  const mrpTotal = buyable.reduce((sum, row) => sum + row.live.price.mrpPaise * row.qty, 0);
  const checking = rows.some((row) => row.kind === "pending") && !failed;
  const blocked = rows.filter((row) => row.kind === "unavailable" || row.kind === "sample").length;

  // Gift pack: the choice sent to the server, and its price for display (the server prices it again).
  const giftInput = giftPack ? toGiftPackInput(giftPack) : null;
  const giftBoxes = giftInput ? giftBoxCount(giftInput.items, giftOptions) : 0;
  const giftPaise = giftInput ? giftPackPaise(giftInput.items, giftOptions) : 0;

  // Display only; the server prices the order again with the same function.
  const draft = priceOrder(buyable.map((row) => ({ unitPricePaise: row.live.price.pricePaise, quantity: row.qty })), null, coupon?.discountPaise ?? 0, onlinePaymentEnabled, giftPaise);
  const chosen: PaymentChoice | null =
    payment === "COD" ? (draft.codAllowed ? "COD" : null) : onlinePaymentEnabled ? payment : null;
  const totals = priceOrder(buyable.map((row) => ({ unitPricePaise: row.live.price.pricePaise, quantity: row.qty })), chosen, coupon?.discountPaise ?? 0, onlinePaymentEnabled, giftPaise);
  const subtotal = totals.subtotalPaise;
  const savings = mrpTotal - subtotal;
  const toFreeShipping = Math.max(FREE_SHIPPING_PAISE - subtotal, 0);
  const busy = phase !== "idle";

  // Why the button can't be pressed yet, if it can't.
  const blocker = !account
    ? null
    : !addressId
      ? "Add a delivery address to continue."
      : !chosen
        ? "Choose a payment method."
        : giftPack && giftBoxes === 0
          ? "Add a gift box, or switch gift packing off."
          : checking
          ? "Checking prices…"
          : failed
            ? failed
            : blocked > 0
              ? "Remove the items that can't be ordered to continue."
              : buyable.length === 0
                ? "Your bag has nothing that can be ordered."
                : null;

  function finish(orderNumber: string, items: { variantId: string; quantity: number }[]) {
    setPhase("done");
    for (const item of items) changeQty(item.variantId, -item.quantity);
    router.push(`/checkout/success?order=${encodeURIComponent(orderNumber)}`);
  }

  async function placeOrder() {
    if (!account || blocker || !chosen || !addressId || busy) return;
    setPlaceError(null);
    setPhase("placing");
    attemptKey.current ??= crypto.randomUUID();
    const items = buyable.map((row) => ({ variantId: row.id, quantity: row.qty }));

    const result = await placeOrderAction({ items, addressId, payment: chosen, attemptKey: attemptKey.current, couponCode: coupon?.code, giftPack: giftInput ?? undefined });
    if (!result.ok) {
      if (result.code === "CONFLICT") attemptKey.current = null; // timed out or stock changed: start fresh
      setPhase("idle");
      setPlaceError(result.message);
      return;
    }
    if (result.data.kind === "confirmed") return finish(result.data.orderNumber, items);

    const { orderNumber, razorpay } = result.data;
    setPhase("paying");
    if (!(await loadRazorpay())) {
      setPhase("idle");
      setPlaceError("The payment window didn't load. Check your connection and try again.");
      return;
    }
    let failure: string | null = null;
    openRazorpay(
      {
        key: razorpay.keyId,
        order_id: razorpay.orderId,
        amount: razorpay.amountPaise,
        currency: razorpay.currency,
        name: "Graphene Toys",
        description: `Order ${orderNumber}`,
        image: `${window.location.origin}/brand/logo.png`,
        prefill: { ...razorpay.prefill, method: razorpay.method },
        notes: { orderNumber },
        theme: { color: "#005da8" },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setPhase((current) => (current === "verifying" ? current : "idle"));
            setPlaceError(
              failure ??
                `Payment not completed. Your toys are held for ${RESERVATION_MINUTES} minutes, so you can try again.`,
            );
          },
        },
        handler: async (response) => {
          setPhase("verifying");
          const verified = await verifyPaymentAction({
            orderNumber,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          if (verified.ok) return finish(verified.data.orderNumber, items);
          setPhase("idle");
          setPlaceError(verified.message);
        },
      },
      (message) => {
        failure = `${message} You can try again or pick another method.`;
      },
    );
  }

  function onAddressSaved(saved: AddressDto) {
    setAddresses((current) => {
      const rest = current.filter((a) => a.id !== saved.id).map((a) => (saved.isDefault ? { ...a, isDefault: false } : a));
      return saved.isDefault ? [saved, ...rest] : current.some((a) => a.id === saved.id) ? current.map((a) => (a.id === saved.id ? saved : a)) : [...rest, saved];
    });
    setAddressId(saved.id);
    setDialog(null);
  }

  const placeLabel = busy
    ? PHASE_LABEL[phase as Exclude<Phase, "idle">]
    : checking
      ? "Checking prices…"
      : !chosen
        ? "Place order"
        : chosen === "COD"
          ? totals.advancePaise > 0
            ? `Pay ${formatInr(totals.advancePaise)} & place order`
            : `Place order · ${formatInr(totals.totalPaise)}`
          : `Pay ${formatInr(totals.totalPaise)}`;

  const placeButton = (className?: string) =>
    !account ? (
      <Link
        href="/login?next=%2Fcheckout"
        className={cn(
          "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary type-label-lg text-on-primary motion-state-change hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md active:scale-[0.98]",
          className,
        )}
      >
        <Lock className="size-4" aria-hidden="true" />
        Sign in to place your order
      </Link>
    ) : (
      <button
        type="button"
        onClick={placeOrder}
        disabled={Boolean(blocker) || busy}
        aria-describedby="place-help"
        className={cn(
          "group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary type-label-lg text-on-primary shadow-sm motion-state-change enabled:hover:-translate-y-0.5 enabled:hover:bg-primary/90 enabled:hover:shadow-md enabled:active:scale-[0.98] disabled:cursor-not-allowed",
          blocker && !busy && "bg-primary/40",
          className,
        )}
      >
        {busy ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Lock className="size-4 transition-transform duration-200 group-enabled:group-hover:-rotate-12" aria-hidden="true" />
        )}
        <span key={placeLabel} className="animate-pop-in tabular-nums">
          {placeLabel}
        </span>
      </button>
    );

  return (
    <div className="grid grid-cols-1 gap-gutter-xl pb-24 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:pb-0">
      <div className="flex min-w-0 flex-col gap-gutter-lg">
      <AddressSection
        signedIn={Boolean(account)}
        mapsEnabled={mapsEnabled}
        addresses={addresses}
        selectedId={addressId}
        onSelect={setAddressId}
        onAdd={() => setDialog({})}
        onEdit={(address) => setDialog({ address })}
      />
      <PaymentSection choice={chosen} onChange={setPayment} codAllowed={draft.codAllowed} onlineEnabled={onlinePaymentEnabled} />
      <section aria-labelledby="items-title" className="flex flex-col gap-gutter-md">
        <div className="flex items-end justify-between gap-gutter-sm">
          <h2 id="items-title" className="flex items-center gap-2.5 type-title-lg text-on-surface">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 type-label-lg text-primary">3</span>
            Review items <span className="text-on-surface-variant tabular-nums">({bag.length})</span>
          </h2>
          <Link
            href="/shop"
            className="group inline-flex items-center gap-1.5 type-label-lg text-primary underline-offset-4 hover:underline"
          >
            <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
            Keep shopping
          </Link>
        </div>

        {failed && (
          <p role="alert" className="flex items-center gap-2 rounded-md bg-error/10 px-gutter-md py-gutter-sm type-body-md text-error">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {failed}
          </p>
        )}

        <ul className="flex flex-col gap-gutter-sm">
          {rows.map((row, i) => (
            <li key={row.id} style={{ animationDelay: `${Math.min(i * 50, 250)}ms` }} className="animate-pop-in">
              <LineItem row={row} note={quote?.notes.get(row.id)} onChange={(delta) => changeQty(row.id, delta)} />
            </li>
          ))}
        </ul>
      </section>
      {giftOptions.length > 0 && <GiftPackSection options={giftOptions} value={giftPack} onChange={setGiftPack} />}
      </div>

      {dialog && account && (
        <AddressDialog
          address={dialog.address}
          defaultName={account.name}
          defaultPhone={account.phone ?? undefined}
          mapsEnabled={mapsEnabled}
          onClose={() => setDialog(null)}
          onSaved={onAddressSaved}
        />
      )}

      {/* Phones: total and the place-order button stay in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-gutter-sm border-t border-outline-variant bg-surface-container-lowest/95 px-page-margin-mobile py-gutter-sm backdrop-blur lg:hidden">
        <div className="flex shrink-0 flex-col">
          <span className="type-label-sm text-on-surface-variant">Total</span>
          <span className="type-title-md text-on-surface tabular-nums">{checking ? "…" : formatInr(totals.totalPaise)}</span>
        </div>
        {placeButton("h-11")}
      </div>

      <aside aria-labelledby="summary-title" className="flex flex-col gap-gutter-md lg:sticky lg:top-28">
        <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
          <h2 id="summary-title" className="type-title-lg text-on-surface">
            Order summary
          </h2>

          {buyable.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-md bg-surface-container-low p-gutter-sm">
              <p className="flex items-center gap-2 type-label-lg text-on-surface">
                <Truck className={cn("size-4", toFreeShipping === 0 ? "text-tertiary" : "text-primary")} aria-hidden="true" />
                {toFreeShipping === 0 ? "You've unlocked free shipping" : `Add ${formatInr(toFreeShipping)} more for free shipping`}
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-surface-container" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-tertiary transition-[width] duration-500 ease-standard"
                  style={{ width: `${Math.min((subtotal / FREE_SHIPPING_PAISE) * 100, 100)}%` }}
                />
              </div>
            </div>
          )}

          {!checking && buyable.length > 0 && (
            <CouponBox
              items={buyable.map((row) => ({ variantId: row.id, quantity: row.qty }))}
              applied={coupon}
              onChange={setCoupon}
              disabled={busy}
            />
          )}

          <dl className="flex flex-col gap-2 type-body-md">
            <SummaryRow label={`Items (${itemCount})`} value={checking ? null : formatInr(mrpTotal)} />
            {savings > 0 && (
              <SummaryRow label="Discount" value={`−${formatInr(savings)}`} valueClassName="text-tertiary font-semibold" />
            )}
            <SummaryRow
              label="Shipping"
              value={checking ? null : totals.shippingPaise === 0 ? "Free" : formatInr(totals.shippingPaise)}
              valueClassName={totals.shippingPaise === 0 ? "text-tertiary font-semibold" : undefined}
            />
            {totals.discountPaise > 0 && coupon && (
              <SummaryRow label={`Coupon (${coupon.code})`} value={`−${formatInr(totals.discountPaise)}`} valueClassName="text-tertiary font-semibold" />
            )}
            {totals.codFeePaise > 0 && <SummaryRow label="Cash on Delivery fee" value={formatInr(totals.codFeePaise)} />}
            {giftPack ? (
              <SummaryRow label="Gift pack" value={giftPaise === 0 ? "Free" : formatInr(giftPaise)} valueClassName={giftPaise === 0 ? "text-tertiary font-semibold" : undefined} />
            ) : (
              <SummaryRow label="Gift-ready box" value="Free" valueClassName="text-tertiary font-semibold" />
            )}
          </dl>

          <div className="flex items-baseline justify-between border-t border-outline-variant pt-gutter-md">
            <span className="type-title-md text-on-surface">Total</span>
            {checking ? (
              <span className="h-7 w-24 animate-pulse rounded-full bg-surface-container" aria-label="Checking prices" />
            ) : (
              <span key={totals.totalPaise} className="animate-pop-in type-headline-md text-on-surface tabular-nums">
                {formatInr(totals.totalPaise)}
              </span>
            )}
          </div>
          {chosen === "COD" && totals.advancePaise > 0 && !checking && (
            <dl className="flex flex-col gap-1.5 rounded-md bg-surface-container-low p-gutter-sm type-body-md">
              <SummaryRow label={`Pay now (${COD_ADVANCE_PERCENT}%)`} value={formatInr(totals.advancePaise)} valueClassName="font-semibold" />
              <SummaryRow label="Pay on delivery" value={formatInr(totals.dueOnDeliveryPaise)} />
            </dl>
          )}
          {savings > 0 && !checking && (
            <p className="-mt-2 type-label-sm text-tertiary">You save {formatInr(savings)} on this order</p>
          )}

          {blocked > 0 && (
            <p className="flex items-start gap-2 rounded-md bg-amber-50 px-gutter-sm py-2 type-label-sm text-amber-950">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {blocked === 1 ? "1 item can't be ordered and isn't counted." : `${blocked} items can't be ordered and aren't counted.`}
            </p>
          )}

          {placeError && (
            <p role="alert" className="flex animate-pop-in items-start gap-2 rounded-md bg-error/10 px-gutter-sm py-2 type-label-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {placeError}
            </p>
          )}

          {placeButton()}
          <p id="place-help" className="text-center type-label-sm text-on-surface-variant">
            {!account
              ? "Your bag stays saved while you sign in."
              : (blocker ?? (chosen === "COD"
                  ? totals.advancePaise > 0
                    ? `Pay ${formatInr(totals.advancePaise)} now to confirm, and ${formatInr(totals.dueOnDeliveryPaise)} in cash on delivery.`
                    : "Pay in cash when your toys arrive."
                  : "You'll pay securely with Razorpay."))}
          </p>
        </div>

        <ul className="grid grid-cols-2 gap-2">
          {[
            { icon: Gift, label: "Ships in a gift-ready box" },
            { icon: Check, label: "Prices checked live" },
          ].map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="group flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-2 type-label-sm text-on-surface shadow-sm motion-state-change hover:-translate-y-0.5 hover:shadow-md"
            >
              <Icon className="size-3.5 shrink-0 text-tertiary transition-transform duration-200 group-hover:scale-125" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function SummaryRow({ label, value, valueClassName }: { label: string; value: string | null; valueClassName?: string }) {
  return (
    <div className="flex items-center justify-between gap-gutter-sm">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className={cn("tabular-nums text-on-surface", valueClassName)}>
        {value ?? <span className="inline-block h-4 w-16 animate-pulse rounded-full bg-surface-container align-middle" />}
      </dd>
    </div>
  );
}

function Thumb({ src, alt, href, muted }: { src: string | null; alt: string; href?: string; muted?: boolean }) {
  const inner = src ? (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="96px"
      className={cn("object-cover transition-transform duration-300 ease-standard group-hover/thumb:scale-110", muted && "grayscale")}
    />
  ) : (
    <span className="flex h-full items-center justify-center bg-linear-to-br from-amber-50 to-amber-100 text-amber-700">
      <Blocks className="size-8" strokeWidth={1.5} aria-hidden="true" />
    </span>
  );
  const className = "group/thumb relative size-20 shrink-0 overflow-hidden rounded-md bg-surface-container-low sm:size-24";
  return href ? (
    <Link href={href} className={className} tabIndex={-1}>
      {inner}
    </Link>
  ) : (
    <span className={className}>{inner}</span>
  );
}

function LineItem({ row, note, onChange }: { row: Row; note?: string; onChange: (delta: number) => void }) {
  const remove = (
    <button
      type="button"
      onClick={() => onChange(-row.qty)}
      className="group/remove inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 type-label-sm text-on-surface-variant motion-state-change hover:bg-error/10 hover:text-error active:scale-95"
    >
      <Trash2 className="size-3.5 transition-transform duration-200 group-hover/remove:-rotate-12" aria-hidden="true" />
      Remove
    </button>
  );

  if (row.kind !== "live") {
    const badge =
      row.kind === "sample" ? "Preview toy, not in the shop yet" : row.kind === "unavailable" ? row.reason : null;
    return (
      <div
        className={cn(
          "flex gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-sm sm:p-gutter-md",
          row.kind !== "pending" && "bg-surface-container-low",
        )}
      >
        <Thumb src={row.item.image} alt={row.item.name} muted={row.kind !== "pending"} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className={cn("line-clamp-2 type-title-md", row.kind === "pending" ? "text-on-surface" : "text-on-surface-variant")}>
            {row.item.name}
          </p>
          {row.kind === "pending" ? (
            <span className="h-4 w-24 animate-pulse rounded-full bg-surface-container" aria-label="Checking price" />
          ) : (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-on-surface/85 px-2.5 py-0.5 type-label-sm font-bold text-surface">
              {badge}
            </span>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <span className="type-label-sm text-on-surface-variant tabular-nums">Qty {row.qty}</span>
            {remove}
          </div>
        </div>
      </div>
    );
  }

  const { live, qty } = row;
  const href = `/shop/${live.productSlug}`;
  const stepClass =
    "flex size-8 items-center justify-center rounded-full text-on-surface motion-state-change hover:bg-surface-container active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="group flex gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-sm motion-card-hover hover:border-outline hover:shadow-card-hover sm:p-gutter-md">
      <Thumb src={live.image?.url ?? null} alt={live.image?.alt ?? live.productName} href={href} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <Link href={href} className="line-clamp-2 type-title-md text-on-surface hover:text-primary">
              {live.productName}
            </Link>
            {live.optionLabel && <p className="type-label-sm text-on-surface-variant">{live.optionLabel}</p>}
          </div>
          <p key={qty} className="shrink-0 animate-pop-in type-title-md text-on-surface tabular-nums">
            {formatInr(live.price.pricePaise * qty)}
          </p>
        </div>

        <p className="flex flex-wrap items-baseline gap-x-2 type-label-sm text-on-surface-variant tabular-nums">
          <span>{formatInr(live.price.pricePaise)} each</span>
          {live.price.discountPercent > 0 && (
            <>
              <span className="line-through">{formatInr(live.price.mrpPaise)}</span>
              <span className="font-semibold text-secondary">{live.price.discountPercent}% off</span>
            </>
          )}
        </p>

        {note && (
          <p className="flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 type-label-sm text-amber-950">
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            {note}
          </p>
        )}
        {live.availability.status === "low_stock" && !note && (
          <p className="type-label-sm font-semibold text-amber-800">Only {live.availability.stockLeft} left</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-lowest p-0.5">
            <button
              type="button"
              aria-label={`Decrease ${live.productName} quantity`}
              disabled={qty <= 1}
              onClick={() => onChange(-1)}
              className={stepClass}
            >
              <Minus className="size-3.5" aria-hidden="true" />
            </button>
            <span key={qty} aria-live="polite" className="w-6 animate-pop-in text-center type-label-lg tabular-nums">
              {qty}
            </span>
            <button
              type="button"
              aria-label={`Increase ${live.productName} quantity`}
              disabled={qty >= live.maxQty}
              onClick={() => onChange(1)}
              className={stepClass}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          {remove}
        </div>
      </div>
    </div>
  );
}

function PlacedNotice() {
  return (
    <div className="flex animate-pop-in flex-col items-center gap-gutter-md rounded-lg bg-tertiary/10 px-gutter-lg py-section text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-tertiary text-white">
        <Check className="size-8" strokeWidth={3} aria-hidden="true" />
      </span>
      <h2 className="type-title-lg text-on-surface">Order placed! Taking you to your confirmation…</h2>
    </div>
  );
}

function EmptyBag() {
  return (
    <div className="flex animate-pop-in flex-col items-center gap-gutter-md rounded-lg bg-surface-container-low px-gutter-lg py-section text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ShoppingBag className="size-8 animate-wiggle" aria-hidden="true" />
      </span>
      <h2 className="type-title-lg text-on-surface">Your bag is empty</h2>
      <p className="max-w-md type-body-md text-on-surface-variant">
        Add a toy or two and come back here to check your order.
      </p>
      <Link
        href="/shop"
        className="inline-flex h-11 items-center rounded-full bg-primary px-6 type-label-lg text-on-primary motion-state-change hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md active:scale-95"
      >
        Browse toys
      </Link>
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your bag" className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-gutter-sm">
        {[0, 1].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg bg-surface-container" />
    </div>
  );
}
