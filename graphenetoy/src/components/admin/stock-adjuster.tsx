"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { adjustStockAction } from "@/app/admin/actions";

import { buttonClass, fieldClass } from "./ui";

const REASONS = [
  { value: "restock", label: "Restock (new units arrived)" },
  { value: "stocktake", label: "Stocktake (counted shelf)" },
  { value: "damaged", label: "Damaged" },
  { value: "lost", label: "Lost or missing" },
  { value: "returned", label: "Returned to shelf" },
  { value: "correction", label: "Correction" },
] as const;

/** Inline editor for one variant's stock. Opens as a small panel under the row. */
export function StockAdjuster({ variantId, onHand, reserved, label }: { variantId: string; onHand: number; reserved: number; label: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"set" | "add">("add");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number]["value"]>("restock");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label={`Adjust stock for ${label}`} className={buttonClass.secondary}>
        Adjust
      </button>
    );
  }

  const n = Number(quantity);
  const valid = quantity.trim() !== "" && Number.isInteger(n) && (mode === "add" ? n !== 0 : n >= 0);
  const result = valid ? (mode === "set" ? n : onHand + n) : null;

  function save() {
    setError(null);
    start(async () => {
      const res = await adjustStockAction({ variantId, mode, quantity: n, reason, notes: notes || undefined });
      if (!res.ok) return setError(res.message);
      setOpen(false);
      setQuantity("");
      setNotes("");
      router.refresh();
    });
  }

  return (
    <div className="flex w-72 flex-col gap-2 rounded-lg border border-outline-variant bg-surface-container-low p-3 text-left">
      <div className="flex gap-1 rounded-full bg-surface-container p-0.5" role="group" aria-label="Adjustment type">
        {(["add", "set"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-full px-3 py-1 type-label-sm ${mode === m ? "bg-surface-container-lowest shadow-sm" : "text-on-surface-variant"}`}
          >
            {m === "add" ? "Add / remove" : "Set to"}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 type-label-sm">
        {mode === "add" ? "Units to add (use − to remove)" : "Counted on shelf"}
        <input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/[^\d-]/g, ""))} className={fieldClass} autoFocus />
      </label>
      <label className="flex flex-col gap-1 type-label-sm">
        Reason
        <select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className={fieldClass}>
          {REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Note (optional)" aria-label="Note" className={fieldClass} />
      <p className="type-label-sm text-on-surface-variant tabular-nums">
        {onHand} on hand{reserved ? `, ${reserved} held` : ""}
        {result !== null ? ` → ${result}` : ""}
      </p>
      {error && (
        <p role="alert" className="rounded-md bg-rose-50 px-2 py-1.5 type-label-sm text-rose-900">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" disabled={!valid || pending} onClick={save} className={buttonClass.primary}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass.secondary}>
          Cancel
        </button>
      </div>
    </div>
  );
}
