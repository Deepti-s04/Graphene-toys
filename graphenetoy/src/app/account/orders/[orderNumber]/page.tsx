import { ArrowLeft, Check, ExternalLink, MapPin, PackageCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getTrackingView, type TrackingView } from "@/modules/shipping/customer";
import { requireUser } from "@/server/authz";

// Track an order (ADR-050): progress bar, the courier's scans, delivery details. Private: the
// session is checked here and the order must belong to the signed-in shopper. Never cached.

export const metadata: Metadata = { title: "Track your order · Graphene Toys", robots: { index: false } };

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const day = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export default function TrackOrderPage({ params }: PageProps<"/account/orders/[orderNumber]">) {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-gutter-md pt-gutter-xl pb-section-lg lg:px-page-margin">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-light-surface-container" aria-busy="true" />}>
            <Tracking params={params} />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

async function Tracking({ params }: { params: PageProps<"/account/orders/[orderNumber]">["params"] }) {
  const session = await requireUser();
  const { orderNumber } = await params;
  if (!/^GT\d{6}-[A-Z0-9]{6}$/.test(orderNumber)) notFound();
  const view = await getTrackingView(session.user.id, orderNumber);
  if (!view) notFound();

  const headline = headlineFor(view);
  const cancelled = view.reached === -1;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <Link href="/account#orders" className="inline-flex items-center gap-1.5 font-body text-label-lg text-light-on-surface-variant hover:text-light-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> Your orders
      </Link>

      <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm lg:p-7">
        <p className="font-mono text-mono-md text-light-on-surface-variant">Order #{view.orderNumber} · placed {day.format(new Date(view.placedAt))}</p>
        <h1 className="mt-1 font-headline text-headline-lg-mobile text-light-on-surface lg:text-headline-lg">{headline.title}</h1>
        {headline.sub && <p className="mt-1 font-body text-body-lg text-light-on-surface-variant">{headline.sub}</p>}

        {!cancelled && <Progress view={view} />}

        {view.parcel?.problem && (
          <p role="status" className="mt-5 rounded-lg bg-amber-50 px-4 py-3 font-body text-body-md text-amber-950">
            <strong>Update from the courier:</strong> {view.parcel.problem}
          </p>
        )}
        {view.paymentMethod === "COD" && view.orderStatus !== "DELIVERED" && !cancelled && (
          <p className="mt-5 rounded-lg bg-light-surface-container px-4 py-3 font-body text-body-md">
            Cash on delivery: please keep <strong>{formatInr(view.dueOnDeliveryPaise)}</strong> ready.
            {view.advancePaise > 0 ? ` You've already paid ${formatInr(view.advancePaise)} online.` : ""}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
        <section aria-labelledby="journey" className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm lg:col-span-2 lg:p-7">
          <h2 id="journey" className="font-headline text-headline-md text-light-on-surface">
            Shipment journey
          </h2>
          {view.parcel ? (
            <>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
                Delhivery tracking number <span className="font-mono text-light-on-surface">{view.parcel.awb}</span>
              </p>
              <Timeline events={view.events} />
              <a href={view.parcel.trackUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary hover:underline">
                See it on Delhivery <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </>
          ) : (
            <p className="mt-3 font-body text-body-md text-light-on-surface-variant">
              {cancelled ? "This order was cancelled." : "We're packing your toys. Tracking details appear here as soon as the courier collects your parcel."}
            </p>
          )}
        </section>

        <div className="flex flex-col gap-gutter-lg">
          <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-headline text-title-lg text-light-on-surface">
              <MapPin className="size-5 text-light-primary" aria-hidden="true" /> Delivering to
            </h2>
            <address className="mt-2 flex flex-col font-body text-body-md not-italic text-light-on-surface-variant">
              <span className="text-light-on-surface">{view.address.name}</span>
              {view.address.lines.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </address>
          </section>
          <section className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-headline text-title-lg text-light-on-surface">
              <PackageCheck className="size-5 text-light-primary" aria-hidden="true" /> In this order
            </h2>
            <ul className="mt-2 flex flex-col gap-2">
              {view.items.map((item) => (
                <li key={item.id} className="font-body text-body-md">
                  <span className="text-light-on-surface">{item.name}</span>
                  {item.variant ? <span className="text-light-on-surface-variant"> · {item.variant}</span> : null}
                  <span className="block font-mono text-mono-md text-light-on-surface-variant">
                    Qty {item.quantity} · {formatInr(item.unitPricePaise)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-light-outline-variant pt-3 font-body text-title-md">
              <span>Total</span>
              <span className="tabular-nums">{formatInr(view.totalPaise)}</span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function headlineFor(view: TrackingView): { title: string; sub: string | null } {
  const parcel = view.parcel;
  const eta = parcel?.expectedDeliveryAt ? `Expected by ${day.format(new Date(parcel.expectedDeliveryAt))}` : null;
  if (view.reached === -1) return { title: "This order was cancelled", sub: null };
  if (view.reached === 4) return { title: "Delivered", sub: parcel?.lastEventAt ? `Delivered ${dateTime.format(new Date(parcel.lastEventAt))}` : null };
  if (view.reached === 3) return { title: "Out for delivery", sub: parcel?.lastLocation ? `Now at ${parcel.lastLocation}. Should reach you today.` : "Should reach you today." };
  if (view.reached === 2) return { title: parcel?.statusLabel ?? "On its way", sub: [parcel?.lastLocation ? `Last seen: ${parcel.lastLocation}` : null, eta].filter(Boolean).join(" · ") || null };
  if (view.reached === 1) return { title: parcel ? "Packed and waiting for the courier" : "We're packing your toys", sub: eta };
  return { title: "Order confirmed", sub: "We'll start packing it shortly." };
}

function Progress({ view }: { view: TrackingView }) {
  return (
    <ol className="mt-7 grid grid-cols-5 gap-1" aria-label="Order progress">
      {view.steps.map((step, i) => {
        const reached = i <= view.reached;
        const current = i === view.reached;
        return (
          <li key={step.key} className="flex flex-col items-center gap-2 text-center" aria-current={current ? "step" : undefined}>
            <div className="flex w-full items-center">
              <span className={cn("h-1 flex-1 rounded-full", i === 0 ? "bg-transparent" : i <= view.reached ? "bg-emerald-600" : "bg-light-outline-variant")} />
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border-2",
                  reached ? "border-emerald-600 bg-emerald-600 text-white" : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant",
                  current && !(view.reached === 4) && "ring-4 ring-emerald-600/20",
                )}
              >
                {reached ? <Check className="size-4" aria-hidden="true" /> : i === 3 ? <Truck className="size-4" aria-hidden="true" /> : <span className="size-2 rounded-full bg-light-outline-variant" />}
              </span>
              <span className={cn("h-1 flex-1 rounded-full", i === view.steps.length - 1 ? "bg-transparent" : i < view.reached ? "bg-emerald-600" : "bg-light-outline-variant")} />
            </div>
            <span className={cn("font-body text-label-sm", reached ? "text-light-on-surface" : "text-light-on-surface-variant")}>{step.label}</span>
            {step.at && reached && <span className="font-body text-label-sm text-light-on-surface-variant">{day.format(new Date(step.at))}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Timeline({ events }: { events: TrackingView["events"] }) {
  if (events.length === 0) return <p className="mt-4 font-body text-body-md text-light-on-surface-variant">No scans yet. Check back soon.</p>;
  const groups: { key: string; items: TrackingView["events"] }[] = [];
  for (const e of events) {
    const key = dayKey(e.at);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(e);
    else groups.push({ key, items: [e] });
  }
  return (
    <div className="mt-5 flex flex-col gap-6">
      {groups.map((g) => (
        <div key={g.key}>
          <h3 className="font-body text-label-lg text-light-on-surface-variant">{day.format(new Date(g.items[0].at))}</h3>
          <ol className="mt-2 flex flex-col border-l-2 border-light-outline-variant pl-5">
            {g.items.map((e, i) => (
              <li key={e.id} className="relative pb-5 last:pb-0">
                <span className={cn("absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-light-surface-container-lowest", g.key === groups[0].key && i === 0 ? "bg-emerald-600 ring-4 ring-emerald-600/20" : "bg-light-outline")} aria-hidden="true" />
                <p className="font-body text-title-md text-light-on-surface">{e.label}</p>
                {e.detail && e.detail !== e.label && <p className="font-body text-body-md text-light-on-surface-variant">{e.detail}</p>}
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  {dateTime.format(new Date(e.at))}
                  {e.location ? ` · ${e.location}` : ""}
                </p>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
