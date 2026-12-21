"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarClock, FlaskConical, RefreshCw, Truck } from "lucide-react";

import { refreshAllTrackingAction, requestPickupAction } from "@/app/admin/actions";
import type { PickupResult } from "@/modules/shipping/pickup";

import { Badge, buttonClass, fieldClass } from "./ui";

/** Request one courier pickup for every parcel waiting at the warehouse, and refresh tracking. */
export function PickupCard({ awaiting, dryRun, defaultDate, defaultTime }: { awaiting: number; dryRun: boolean; defaultDate: string; defaultTime: string }) {
  const router = useRouter();
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(defaultTime);
  const [pending, start] = useTransition();
  const [syncing, startSync] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PickupResult | null>(null);
  const [synced, setSynced] = useState<string | null>(null);

  function request() {
    setError(null);
    setResult(null);
    start(async () => {
      const res = await requestPickupAction({ date, time });
      if (!res.ok) return setError(res.message);
      setResult(res.data);
      if (res.data.mode === "live") router.refresh();
    });
  }

  function refresh() {
    setSynced(null);
    startSync(async () => {
      const res = await refreshAllTrackingAction();
      if (!res.ok) return setSynced(res.message);
      setSynced(res.data.skipped ? "Delhivery isn't set up yet." : `Checked ${res.data.checked} parcel${res.data.checked === 1 ? "" : "s"}, ${res.data.updated} updated.`);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Truck className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="type-title-md">
              {awaiting} parcel{awaiting === 1 ? "" : "s"} waiting for pickup
            </p>
            <p className="type-label-sm text-on-surface-variant">One request covers all of them.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dryRun ? (
            <Badge tone="warn">
              <FlaskConical className="mr-1 size-3" aria-hidden="true" /> Dry run
            </Badge>
          ) : (
            <Badge tone="good">Live</Badge>
          )}
          <button type="button" onClick={refresh} disabled={syncing} className={buttonClass.secondary}>
            <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh tracking
          </button>
        </div>
      </div>
      {synced && <p className="type-label-sm text-on-surface-variant">{synced}</p>}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="type-label-sm text-on-surface-variant">Pickup date</span>
          <input type="date" value={date} min={defaultDate} onChange={(e) => setDate(e.target.value)} className={`${fieldClass} w-44`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="type-label-sm text-on-surface-variant">Around</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${fieldClass} w-32`} />
        </label>
        <button type="button" onClick={request} disabled={pending || awaiting === 0} className={buttonClass.primary}>
          <CalendarClock className="size-4" aria-hidden="true" /> {pending ? "Working…" : dryRun ? "Request pickup (dry run)" : "Request pickup"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 type-label-lg text-rose-950">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="rounded-lg border border-outline-variant p-3 type-label-lg">
          {result.mode === "dry-run" ? (
            <>
              <p>Dry run only. Nothing was sent to Delhivery.</p>
              <p className="mt-1 type-label-sm text-on-surface-variant">Would collect {result.orders.length} parcel{result.orders.length === 1 ? "" : "s"}: {result.orders.join(", ")}</p>
              <pre className="mt-2 overflow-auto rounded-md bg-surface-container p-3 type-label-sm">{JSON.stringify(result.request, null, 2)}</pre>
            </>
          ) : (
            <p>
              Pickup scheduled for {result.count} parcel{result.count === 1 ? "" : "s"}.{result.pickupId ? ` Delhivery pickup ID ${result.pickupId}.` : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
