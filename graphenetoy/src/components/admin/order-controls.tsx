"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { changeOrderStatusAction } from "@/app/admin/actions";

import { buttonClass, fieldClass } from "./ui";

/** Next-step button and cancel form for one order. The server decides what is allowed. */
export function OrderControls({
  orderId,
  next,
  canCancel,
}: {
  orderId: string;
  next: { to: string; label: string } | null;
  canCancel: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  function run(to: string, why?: string) {
    setError(null);
    start(async () => {
      const result = await changeOrderStatusAction({ orderId, to, reason: why });
      if (!result.ok) return setError(result.message);
      setCancelling(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {next && (
          <button type="button" disabled={pending} onClick={() => run(next.to)} className={buttonClass.primary}>
            {pending && !cancelling ? "Saving…" : next.label}
          </button>
        )}
        {canCancel && !cancelling && (
          <button type="button" onClick={() => setCancelling(true)} className={buttonClass.danger}>
            Cancel order
          </button>
        )}
      </div>
      {cancelling && (
        <div className="flex flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-3">
          <label htmlFor="cancel-reason" className="type-label-lg">
            Why is this order being cancelled?
          </label>
          <input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={fieldClass} placeholder="e.g. customer asked, address unreachable" />
          <p className="type-label-sm text-on-surface-variant">The toys go back into stock. This can&apos;t be undone.</p>
          <div className="flex gap-2">
            <button type="button" disabled={pending || !reason.trim()} onClick={() => run("CANCELLED", reason)} className={buttonClass.danger}>
              {pending ? "Cancelling…" : "Cancel this order"}
            </button>
            <button type="button" onClick={() => setCancelling(false)} className={buttonClass.secondary}>
              Keep order
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 type-body-md text-rose-900">
          {error}
        </p>
      )}
    </div>
  );
}
