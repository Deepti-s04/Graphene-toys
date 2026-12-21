"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveGiftOptionAction } from "@/app/admin/actions";
import { formatInr } from "@/lib/money";

import { Badge, buttonClass, fieldClass, td } from "./ui";

export type GiftOptionRow = {
  id: string;
  groupKey: string;
  label: string;
  detail: string;
  emoji: string;
  pricePaise: number;
  trackStock: boolean;
  onHand: number;
  reserved: number;
  isActive: boolean;
};

const toPaise = (rupees: string) => Math.round(Number(rupees) * 100);
const rupees = (paise: number) => (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));

/** One gift option as an editable table row: name, price, stock, visibility. */
export function GiftOptionEditor({ option }: { option: GiftOptionRow }) {
  const router = useRouter();
  const [label, setLabel] = useState(option.label);
  const [detail, setDetail] = useState(option.detail);
  const [emoji, setEmoji] = useState(option.emoji);
  const [price, setPrice] = useState(rupees(option.pricePaise));
  const [track, setTrack] = useState(option.trackStock);
  const [onHand, setOnHand] = useState(String(option.onHand));
  const [active, setActive] = useState(option.isActive);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const pricePaise = toPaise(price);
  const stock = Number(onHand);
  const valid = label.trim() !== "" && emoji.trim() !== "" && Number.isFinite(pricePaise) && pricePaise >= 0 && Number.isInteger(stock) && stock >= 0;
  const dirty =
    label !== option.label || detail !== option.detail || emoji !== option.emoji || pricePaise !== option.pricePaise ||
    track !== option.trackStock || stock !== option.onHand || active !== option.isActive;
  const sellable = option.onHand - option.reserved;

  function save() {
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await saveGiftOptionAction({
        id: option.id, groupKey: option.groupKey, label, detail, emoji, pricePaise, trackStock: track, onHand: stock, isActive: active,
      });
      if (!res.ok) return setError(res.message);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <tr className="align-top">
      <td className={td}>
        <div className="flex items-start gap-2">
          <input aria-label="Emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={8} className={`${fieldClass} w-14 text-center`} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <input aria-label="Name" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} className={fieldClass} />
            <input aria-label="Short description" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={120} placeholder="Short description" className={`${fieldClass} type-label-sm`} />
          </div>
        </div>
      </td>
      <td className={td}>
        <label className="flex items-center gap-1 type-label-lg">
          <span aria-hidden="true">₹</span>
          <input aria-label="Price in rupees" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} className={`${fieldClass} w-24 tabular-nums`} />
        </label>
        {pricePaise === 0 && <span className="type-label-sm text-on-surface-variant">Free</span>}
      </td>
      <td className={td}>
        <div className="flex flex-col gap-1.5">
          <label className="flex items-center gap-2 type-label-sm">
            <input type="checkbox" checked={track} onChange={(e) => setTrack(e.target.checked)} className="size-4 accent-primary" />
            Count stock
          </label>
          {track ? (
            <>
              <input aria-label="Units on hand" inputMode="numeric" value={onHand} onChange={(e) => setOnHand(e.target.value.replace(/\D/g, ""))} className={`${fieldClass} w-24 tabular-nums`} />
              <span className="type-label-sm text-on-surface-variant">
                {option.reserved > 0 ? `${option.reserved} held by open orders · ` : ""}
                {option.trackStock ? (sellable <= 0 ? "sold out now" : `${sellable} sellable`) : "not counted yet"}
              </span>
            </>
          ) : (
            <span className="type-label-sm text-on-surface-variant">Always available</span>
          )}
        </div>
      </td>
      <td className={td}>
        <label className="flex items-center gap-2 type-label-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-primary" />
          {active ? "Shown at checkout" : "Hidden"}
        </label>
        {option.isActive && option.trackStock && sellable <= 0 && <Badge tone="bad">Sold out</Badge>}
        {option.isActive && option.trackStock && sellable > 0 && sellable <= 5 && <Badge tone="warn">Low</Badge>}
      </td>
      <td className={`${td} text-right`}>
        <div className="flex flex-col items-end gap-1">
          <button type="button" onClick={save} disabled={!dirty || !valid || pending} className={buttonClass.primary}>
            {pending ? "Saving…" : "Save"}
          </button>
          {saved && !dirty && <span className="type-label-sm text-emerald-700">Saved at {formatInr(pricePaise)}</span>}
          {error && <span role="alert" className="max-w-48 type-label-sm text-rose-900">{error}</span>}
        </div>
      </td>
    </tr>
  );
}
