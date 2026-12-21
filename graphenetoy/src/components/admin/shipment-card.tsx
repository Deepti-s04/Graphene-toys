"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ExternalLink, FlaskConical, RefreshCw, Truck } from "lucide-react";

import { createShipmentAction, refreshTrackingAction } from "@/app/admin/actions";
import type { ShipmentResult } from "@/modules/shipping/service";

import { Badge, buttonClass } from "./ui";

export type ShipmentEventRow = { id: string; at: string; label: string; detail: string | null; location: string | null };
export type ShipmentRow = {
  id: string;
  awb: string | null;
  status: string;
  statusLabel: string;
  labelUrl: string | null;
  createdAt: string;
  note: string | null;
  expectedDeliveryAt: string | null;
  lastLocation: string | null;
  events: ShipmentEventRow[];
};

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayOnly = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/**
 * The Shipping card on an order. "Create shipment" books it with Delhivery, or in dry-run mode
 * (the default) only shows the request that would be sent, so nothing real can happen by accident.
 */
export function ShipmentCard({
  orderId,
  shipments,
  canCreate,
  blockedReason,
  dryRun,
  auto,
}: {
  orderId: string;
  shipments: ShipmentRow[];
  canCreate: boolean;
  blockedReason: string | null;
  dryRun: boolean;
  auto: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShipmentResult | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const [refreshNote, setRefreshNote] = useState<string | null>(null);

  function refreshTracking() {
    setRefreshNote(null);
    startRefresh(async () => {
      const res = await refreshTrackingAction({ orderId });
      if (!res.ok) return setRefreshNote(res.message);
      setRefreshNote(res.data.skipped ? "Delhivery isn't set up yet." : res.data.updated > 0 ? "Updated from Delhivery." : "Already up to date.");
      router.refresh();
    });
  }

  function create() {
    setError(null);
    setResult(null);
    start(async () => {
      const res = await createShipmentAction({ orderId });
      if (!res.ok) return setError(res.message);
      setResult(res.data);
      if (res.data.mode === "live") router.refresh();
    });
  }

  const live = shipments.filter((s) => s.status !== "CANCELLED");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {dryRun ? (
          <Badge tone="warn">
            <FlaskConical className="mr-1 size-3" aria-hidden="true" /> Dry run
          </Badge>
        ) : (
          <Badge tone="good">
            <Truck className="mr-1 size-3" aria-hidden="true" /> Live
          </Badge>
        )}
        <span className="type-label-sm text-on-surface-variant">{dryRun ? "Nothing is sent to Delhivery." : "Creates a real shipment."}</span>
      </div>
      <div>
        <p className="type-label-sm text-on-surface-variant">
          {auto ? "A shipment is created automatically when an order is confirmed. Use the button below if that didn't happen." : "Automatic creation is off: use the button below."}
        </p>
      </div>

      {live.length > 0 && (
        <ul className="flex flex-col gap-2">
          {live.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-lg bg-surface-container-low px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="type-label-lg">{s.awb ? `AWB ${s.awb}` : "Being created…"}</p>
                <p className="type-label-sm text-on-surface-variant">
                  {s.statusLabel}
                  {s.lastLocation ? ` · ${s.lastLocation}` : ""}
                  {s.expectedDeliveryAt ? ` · expected ${dayOnly.format(new Date(s.expectedDeliveryAt))}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {s.labelUrl && (
                  <a href={s.labelUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 type-label-lg text-primary hover:underline">
                    Label <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
                {s.awb && (
                  <a href={`https://www.delhivery.com/track-v2/package/${encodeURIComponent(s.awb)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 type-label-lg text-primary hover:underline">
                    Track <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
              </div>
              {s.events.length > 0 && (
                <details>
                  <summary className="cursor-pointer type-label-lg text-primary">Tracking history ({s.events.length})</summary>
                  <ol className="mt-2 flex flex-col gap-2 border-l-2 border-outline-variant pl-3">
                    {s.events.map((e) => (
                      <li key={e.id}>
                        <p className="type-label-lg">{e.label}</p>
                        {e.detail && e.detail !== e.label && <p className="type-label-sm text-on-surface-variant">{e.detail}</p>}
                        <p className="type-label-sm text-on-surface-variant">
                          {when.format(new Date(e.at))}
                          {e.location ? ` · ${e.location}` : ""}
                        </p>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}

      {live.some((s) => s.awb) && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={refreshTracking} disabled={refreshing} className={buttonClass.secondary}>
            <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh tracking
          </button>
          {refreshNote && <span className="type-label-sm text-on-surface-variant">{refreshNote}</span>}
        </div>
      )}

      {canCreate ? (
        <button type="button" onClick={create} disabled={pending} className={buttonClass.primary}>
          {pending ? "Working…" : dryRun ? "Preview shipment (dry run)" : "Create shipment"}
        </button>
      ) : (
        blockedReason && <p className="type-label-sm text-on-surface-variant">{blockedReason}</p>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 type-label-lg text-rose-950">
          {error}
        </p>
      )}

      {result && (
        <div role="status" className="flex flex-col gap-2 rounded-lg border border-outline-variant p-3">
          {result.mode === "dry-run" ? (
            <>
              <p className="type-label-lg">Dry run only. Nothing was sent or saved.</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 type-label-sm">
                <dt className="text-on-surface-variant">Payment</dt>
                <dd>
                  {result.request.shipments[0].payment_mode}
                  {result.request.shipments[0].payment_mode === "COD" ? ` · collect ₹${result.request.shipments[0].cod_amount}` : ""}
                </dd>
                <dt className="text-on-surface-variant">Parcel</dt>
                <dd>
                  {result.request.shipments[0].weight} g · {result.request.shipments[0].shipment_length}×{result.request.shipments[0].shipment_width}×{result.request.shipments[0].shipment_height} cm
                </dd>
                <dt className="text-on-surface-variant">Pickup from</dt>
                <dd>{result.request.pickup_location.name}</dd>
                <dt className="text-on-surface-variant">PIN code</dt>
                <dd>
                  {result.serviceability
                    ? `${result.request.shipments[0].pin}${result.serviceability.city ? ` · ${result.serviceability.city}` : ""} · delivers (COD ${result.serviceability.cod ? "yes" : "no"}, prepaid ${result.serviceability.prepaid ? "yes" : "no"})`
                    : "not checked"}
                </dd>
              </dl>
              {result.warnings.map((w) => (
                <p key={w} className="type-label-sm text-amber-900">
                  {w}
                </p>
              ))}
              <details>
                <summary className="cursor-pointer type-label-lg text-primary">Show the request that would be sent</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded-md bg-surface-container p-3 type-label-sm whitespace-pre-wrap">{JSON.stringify(result.request, null, 2)}</pre>
              </details>
            </>
          ) : (
            <>
              <p className="type-label-lg">Shipment created. AWB {result.awb}</p>
              {result.labelUrl && (
                <a href={result.labelUrl} target="_blank" rel="noopener noreferrer" className="type-label-lg text-primary hover:underline">
                  Open the label
                </a>
              )}
              {result.warnings.map((w) => (
                <p key={w} className="type-label-sm text-amber-900">
                  {w}
                </p>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
