"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteCouponAction, saveCouponAction } from "@/app/admin/actions";

import { Card, buttonClass, fieldClass } from "./ui";

export type CouponFormValues = {
  id?: string;
  code: string;
  title: string;
  description: string;
  type: "PERCENT" | "FLAT";
  value: string;
  maxDiscount: string;
  minSubtotal: string;
  startsAt: string;
  expiresAt: string;
  usageLimit: string;
  perUserLimit: string;
  firstOrderOnly: boolean;
  isListed: boolean;
  isActive: boolean;
};

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="type-label-lg text-on-surface">{label}</span>
      {children}
      {hint && !error && <span className="type-label-sm text-on-surface-variant">{hint}</span>}
      {error && (
        <span role="alert" className="type-label-sm text-rose-900">
          {error}
        </span>
      )}
    </label>
  );
}

function Check({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 accent-primary" />
      <span className="flex flex-col">
        <span className="type-label-lg text-on-surface">{label}</span>
        <span className="type-label-sm text-on-surface-variant">{hint}</span>
      </span>
    </label>
  );
}

export function CouponForm({ initial, used }: { initial: CouponFormValues; used?: number }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof CouponFormValues>(key: K, value: CouponFormValues[K]) => {
    setSaved(false);
    setV((p) => ({ ...p, [key]: value }));
  };
  const err = (path: string) => fields[path]?.[0];
  const percent = v.type === "PERCENT";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFields({});
    start(async () => {
      const res = await saveCouponAction({ ...v, perUserLimit: v.perUserLimit });
      if (!res.ok) {
        setError(res.message);
        setFields(res.fields ?? {});
        return;
      }
      setSaved(true);
      if (!v.id) router.replace(`/admin/coupons/${res.data.id}`);
      else router.refresh();
    });
  }

  function remove() {
    if (!v.id || !window.confirm(`Delete ${v.code}? This can't be undone.`)) return;
    start(async () => {
      const res = await deleteCouponAction({ couponId: v.id });
      if (!res.ok) return setError(res.message);
      router.replace("/admin/coupons");
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-gutter-md">
      <Card title="The offer">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" hint="What shoppers type. Can't be changed once it has been used." error={err("code")}>
            <input value={v.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={`${fieldClass} uppercase tracking-wide`} maxLength={24} placeholder="WELCOME10" />
          </Field>
          <Field label="Title" hint="Shown in the offers list." error={err("title")}>
            <input value={v.title} onChange={(e) => set("title", e.target.value)} className={fieldClass} maxLength={80} placeholder="10% off your first order" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Details (optional)" hint="One line of small print, for example “On orders above ₹799”." error={err("description")}>
              <input value={v.description} onChange={(e) => set("description", e.target.value)} className={fieldClass} maxLength={200} />
            </Field>
          </div>
          <Field label="Type">
            <select value={v.type} onChange={(e) => set("type", e.target.value as "PERCENT" | "FLAT")} className={fieldClass}>
              <option value="PERCENT">Percentage off</option>
              <option value="FLAT">Flat amount off</option>
            </select>
          </Field>
          <Field label={percent ? "Percentage (1–100)" : "Amount off (₹)"} error={err("value")}>
            <input inputMode="decimal" value={v.value} onChange={(e) => set("value", e.target.value)} className={fieldClass} placeholder={percent ? "10" : "100"} />
          </Field>
          {percent && (
            <Field label="Maximum discount (₹, optional)" hint="Caps a percentage, e.g. “10% off, up to ₹400”." error={err("maxDiscount")}>
              <input inputMode="decimal" value={v.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} className={fieldClass} placeholder="400" />
            </Field>
          )}
          <Field label="Minimum order (₹)" hint="Items total needed. Leave 0 for none." error={err("minSubtotal")}>
            <input inputMode="decimal" value={v.minSubtotal} onChange={(e) => set("minSubtotal", e.target.value)} className={fieldClass} placeholder="0" />
          </Field>
        </div>
      </Card>

      <Card title="When and how often">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts (India time)" error={err("startsAt")}>
            <input type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt", e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Ends (optional)" hint="Leave empty for no end date." error={err("expiresAt")}>
            <input type="datetime-local" value={v.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} className={fieldClass} />
          </Field>
          <Field label="Total uses allowed (optional)" hint={used ? `Used ${used} so far.` : "Across all shoppers. Leave empty for unlimited."} error={err("usageLimit")}>
            <input inputMode="numeric" value={v.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className={fieldClass} placeholder="500" />
          </Field>
          <Field label="Uses per shopper" error={err("perUserLimit")}>
            <input inputMode="numeric" value={v.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className={fieldClass} />
          </Field>
        </div>
        <div className="mt-5 flex flex-col gap-4">
          <Check label="First order only" hint="Only shoppers who haven't placed an order yet." checked={v.firstOrderOnly} onChange={(c) => set("firstOrderOnly", c)} />
          <Check label="Show in the offers list" hint="Listed offers appear on the account page and at checkout. Unlisted codes still work when typed." checked={v.isListed} onChange={(c) => set("isListed", c)} />
          <Check label="Active" hint="Untick to pause it without deleting." checked={v.isActive} onChange={(c) => set("isActive", c)} />
        </div>
      </Card>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 type-label-lg text-rose-950">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : v.id ? "Save changes" : "Create coupon"}
        </button>
        {saved && <span className="type-label-lg text-emerald-800">Saved.</span>}
        {v.id && (
          <button type="button" disabled={pending} onClick={remove} className={`${buttonClass.danger} ml-auto`}>
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
