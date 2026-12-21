"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveGiftOptionAction } from "@/app/admin/actions";
import { GIFT_GROUPS } from "@/modules/checkout/gift-pack";

import { buttonClass, fieldClass } from "./ui";

/** Adds a new gift option to one of the groups. Starts hidden-free and with stock counting on. */
export function NewGiftOption() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [groupKey, setGroupKey] = useState<string>(GIFT_GROUPS[0].key);
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const [emoji, setEmoji] = useState("🎁");
  const [price, setPrice] = useState("");
  const [onHand, setOnHand] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass.secondary}>
        Add an option
      </button>
    );
  }

  const pricePaise = Math.round(Number(price || "0") * 100);
  const stock = Number(onHand || "0");
  const valid = label.trim() !== "" && emoji.trim() !== "" && pricePaise >= 0 && Number.isInteger(stock) && stock >= 0;

  function add() {
    setError(null);
    start(async () => {
      const res = await saveGiftOptionAction({ groupKey, label, detail, emoji, pricePaise, trackStock: true, onHand: stock, isActive: true });
      if (!res.ok) return setError(res.message);
      setOpen(false);
      setLabel("");
      setDetail("");
      setPrice("");
      setOnHand("");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
      <p className="type-title-md">New gift option</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 type-label-sm">
          Group
          <select value={groupKey} onChange={(e) => setGroupKey(e.target.value)} className={fieldClass}>
            {GIFT_GROUPS.map((g) => (
              <option key={g.key} value={g.key}>{g.title}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 type-label-sm">
          Name
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 type-label-sm sm:col-span-2">
          Short description
          <input value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={120} className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 type-label-sm">
          Emoji
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={8} className={`${fieldClass} w-20 text-center`} />
        </label>
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1 type-label-sm">
            Price (₹, 0 = free)
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} className={fieldClass} />
          </label>
          <label className="flex flex-1 flex-col gap-1 type-label-sm">
            Units in stock
            <input inputMode="numeric" value={onHand} onChange={(e) => setOnHand(e.target.value.replace(/\D/g, ""))} className={fieldClass} />
          </label>
        </div>
      </div>
      {error && <p role="alert" className="type-label-sm text-rose-900">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={add} disabled={!valid || pending} className={buttonClass.primary}>
          {pending ? "Adding…" : "Add option"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass.secondary}>Cancel</button>
      </div>
    </div>
  );
}
