import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";

import { Badge, Card, OrderBadge, PageHeader, dateTime } from "@/components/admin/ui";
import { OrderControls } from "@/components/admin/order-controls";
import { formatInr } from "@/lib/money";
import { CANCELLABLE, NEXT_STATUS, STATUS_LABEL, getOrderForAdmin } from "@/modules/admin/orders";
import { readGiftPackSnapshot } from "@/modules/checkout/gift-pack";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Order" };

export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading order…</p>}>
      <Order params={params} />
    </Suspense>
  );
}

type Snapshot = { fullName?: string; phone?: string; line1?: string; line2?: string; landmark?: string; city?: string; state?: string; pincode?: string; deliveryInstructions?: string };

async function Order({ params }: { params: PageProps<"/admin/orders/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const found = await getOrderForAdmin(id);
  if (!found) notFound();
  const { order, history } = found;
  const a = (order.deliveryAddressSnapshot ?? {}) as Snapshot;
  const next = NEXT_STATUS[order.status] ?? null;
  const payment = order.paymentAttempts[0];
  const gift = readGiftPackSnapshot(order.giftPackSnapshot);

  return (
    <>
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 type-label-lg text-on-surface-variant hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All orders
      </Link>
      <PageHeader
        title={`Order #${order.orderNumber}`}
        description={`Placed ${dateTime(order.createdAt)} by ${order.user.name}`}
        actions={
          <>
            <Badge>{order.paymentMethod === "COD" ? "Cash on delivery" : "Paid online"}</Badge>
            <OrderBadge status={order.status} label={STATUS_LABEL[order.status]} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-3">
        <div className="flex flex-col gap-gutter-md lg:col-span-2">
          <Card title="Items">
            <ul className="divide-y divide-outline-variant">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="type-label-lg">{item.productNameSnapshot}</p>
                    <p className="type-label-sm text-on-surface-variant">
                      {item.variantNameSnapshot ? `${item.variantNameSnapshot} · ` : ""}SKU {item.skuSnapshot}
                    </p>
                    <p className="type-label-sm text-on-surface-variant tabular-nums">
                      {formatInr(item.unitPricePaise)} × {item.quantity}
                    </p>
                  </div>
                  <span className="type-label-lg tabular-nums">{formatInr(item.lineTotalPaise)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 flex flex-col gap-1.5 border-t border-outline-variant pt-4 type-body-md">
              <Row label="Subtotal" value={formatInr(order.subtotalPaise)} />
              {order.discountPaise > 0 && <Row label="Discount" value={`− ${formatInr(order.discountPaise)}`} />}
              <Row label="Shipping" value={order.shippingPaise === 0 ? "Free" : formatInr(order.shippingPaise)} />
              {order.giftPackPaise > 0 && <Row label="Gift pack" value={formatInr(order.giftPackPaise)} />}
              {order.codFeePaise > 0 && <Row label="COD fee" value={formatInr(order.codFeePaise)} />}
              {order.taxPaise > 0 && <Row label="Tax" value={formatInr(order.taxPaise)} />}
              <div className="flex justify-between border-t border-outline-variant pt-2 type-title-md">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatInr(order.totalPaise)}</dd>
              </div>
            </dl>
          </Card>

          {gift && (
            <Card title="Gift pack: pack this order as a gift">
              <ul className="flex flex-col gap-1.5 type-body-md">
                {gift.items.map((item) => (
                  <li key={item.group + item.id} className="flex justify-between gap-4">
                    <span>
                      <span className="text-on-surface-variant">{item.group}:</span> {item.label}{" "}
                      <span className="font-semibold tabular-nums">× {item.quantity}</span>
                    </span>
                    <span className="tabular-nums">{item.linePaise === 0 ? "Free" : formatInr(item.linePaise)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 type-body-md">
                <span className="text-on-surface-variant">Message: </span>
                {gift.message ? <q>{gift.message}</q> : <span className="text-on-surface-variant">none</span>}
              </p>
              {gift.note && (
                <p className="mt-1 type-body-md">
                  <span className="text-on-surface-variant">How to split across boxes: </span>
                  {gift.note}
                </p>
              )}
              {gift.hidePrices && <p className="mt-1 type-label-lg text-rose-900">Do not put prices or the invoice in the box.</p>}
            </Card>
          )}

          <Card title="Payment">
            {order.paymentMethod === "COD" ? (
              <p className="type-body-md">Collect {formatInr(order.totalPaise)} in cash on delivery.</p>
            ) : order.paymentAttempts.length === 0 ? (
              <p className="type-body-md text-on-surface-variant">No payment attempt recorded.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {order.paymentAttempts.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-container-low px-3 py-2">
                    <div className="min-w-0">
                      <p className="type-label-lg">
                        {formatInr(p.amountPaise)} · {p.method ?? "method unknown"}
                      </p>
                      <p className="truncate type-label-sm text-on-surface-variant">{p.providerPaymentId ?? p.providerOrderId ?? "—"}</p>
                      {p.failureMessage && <p className="type-label-sm text-rose-900">{p.failureMessage}</p>}
                    </div>
                    <Badge tone={p.status === "CAPTURED" ? "good" : p.status === "FAILED" ? "bad" : "warn"}>{p.status.toLowerCase()}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="History">
            {history.length === 0 ? (
              <p className="type-body-md text-on-surface-variant">No admin changes yet.</p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {history.map((h) => (
                  <li key={h.id} className="type-body-md">
                    <span className="type-label-lg">{h.action.replace(/^order\./, "").replace(/_/g, " ")}</span>
                    <span className="text-on-surface-variant">
                      {" "}· {h.actor?.name ?? "system"} · {dateTime(h.createdAt)}
                    </span>
                    {h.reason && <span className="block type-label-sm text-on-surface-variant">“{h.reason}”</span>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-gutter-md">
          <Card title="Fulfilment">
            {order.status === "PENDING_PAYMENT" ? (
              <p className="type-body-md text-on-surface-variant">Waiting for payment. Nothing to do; it expires on its own.</p>
            ) : next || CANCELLABLE.includes(order.status) ? (
              <OrderControls orderId={order.id} next={next} canCancel={CANCELLABLE.includes(order.status)} />
            ) : (
              <p className="type-body-md text-on-surface-variant">This order is {STATUS_LABEL[order.status].toLowerCase()}. No further steps.</p>
            )}
            {payment?.status === "CAPTURED" && CANCELLABLE.includes(order.status) && (
              <p className="mt-3 type-label-sm text-on-surface-variant">Paid online: cancelling needs a refund, which isn&apos;t built yet.</p>
            )}
          </Card>

          <Card title="Customer">
            <p className="type-label-lg">{order.user.name}</p>
            <p className="type-body-md text-on-surface-variant">{order.user.email}</p>
            {order.user.phoneNumber && <p className="type-body-md text-on-surface-variant">{order.user.phoneNumber}</p>}
          </Card>

          <Card title="Deliver to">
            <address className="flex flex-col gap-0.5 type-body-md not-italic">
              <span className="type-label-lg">{a.fullName}</span>
              <span>{[a.line1, a.line2].filter(Boolean).join(", ")}</span>
              {a.landmark && <span>Landmark: {a.landmark}</span>}
              <span>
                {[a.city, a.state].filter(Boolean).join(", ")} {a.pincode}
              </span>
              {a.phone && <span className="text-on-surface-variant">{a.phone}</span>}
              {a.deliveryInstructions && <span className="mt-1 type-label-sm text-on-surface-variant">Note: {a.deliveryInstructions}</span>}
            </address>
            {order.customerNote && <p className="mt-3 type-label-sm text-on-surface-variant">Customer note: {order.customerNote}</p>}
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
