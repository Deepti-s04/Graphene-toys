"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ImagePlus, LoaderCircle, Plus, Trash2 } from "lucide-react";

import { saveProductAction, signImageUploadAction } from "@/app/admin/actions";

import { Card, buttonClass, fieldClass } from "./ui";

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  shortDescription: string;
  amazonAsin: string;
  description: string;
  categoryId: string;
  brandId: string;
  ageMin: number | null;
  ageMax: number | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  highlights: string[];
  playSteps: string[];
  boxContents: string[];
  safetyNotes: string[];
  specifications: { label: string; value: string }[];
  variants: { id?: string; sku: string; name: string; mrp: string; price: string; isActive: boolean; stock: number }[];
  images: { id?: string; url: string; alt: string; publicId?: string; width?: number; height?: number }[];
};

export const EMPTY_PRODUCT: ProductFormValues = {
  name: "",
  slug: "",
  shortDescription: "",
  amazonAsin: "",
  description: "",
  categoryId: "",
  brandId: "",
  ageMin: null,
  ageMax: null,
  status: "DRAFT",
  highlights: [],
  playSteps: [],
  boxContents: [],
  safetyNotes: [],
  specifications: [],
  variants: [{ sku: "", name: "", mrp: "", price: "", isActive: true, stock: 0 }],
  images: [],
};

type Option = { id: string; name: string };

const toLines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const specToText = (s: { label: string; value: string }[]) => s.map((x) => `${x.label}: ${x.value}`).join("\n");
function textToSpecs(text: string) {
  return toLines(text)
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0 ? { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() } : null;
    })
    .filter((s): s is { label: string; value: string } => !!s && !!s.value);
}

export function ProductForm({ initial, categories, brands }: { initial: ProductFormValues; categories: Option[]; brands: Option[] }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  // Textareas keep their own raw text so typing a newline doesn't get trimmed away mid-edit.
  const [text, setText] = useState({
    highlights: initial.highlights.join("\n"),
    playSteps: initial.playSteps.join("\n"),
    boxContents: initial.boxContents.join("\n"),
    safetyNotes: initial.safetyNotes.join("\n"),
    specifications: specToText(initial.specifications),
  });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => {
    setSaved(false);
    setV((p) => ({ ...p, [key]: value }));
  };
  const setVariant = (i: number, patch: Partial<ProductFormValues["variants"][number]>) =>
    set("variants", v.variants.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setImage = (i: number, patch: Partial<ProductFormValues["images"][number]>) =>
    set("images", v.images.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const err = (path: string) => fields[path]?.[0];

  // Photos go from the browser straight to Cloudinary with a signature from our server.
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  async function uploadFiles(files: File[]) {
    setUploadError(null);
    const added: ProductFormValues["images"] = [];
    for (const file of files) {
      if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) {
        setUploadError(`${file.name}: use a JPG, PNG, WebP or AVIF photo.`);
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setUploadError(`${file.name} is over 10 MB. Resize it and try again.`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const signed = await signImageUploadAction();
        if (!signed.ok) {
          setUploadError(signed.message);
          break;
        }
        const form = new FormData();
        form.set("file", file);
        form.set("api_key", signed.data.apiKey);
        form.set("timestamp", String(signed.data.timestamp));
        form.set("folder", signed.data.folder);
        form.set("allowed_formats", signed.data.allowedFormats);
        form.set("signature", signed.data.signature);
        const response = await fetch(signed.data.uploadUrl, { method: "POST", body: form });
        const body = (await response.json()) as { secure_url?: string; public_id?: string; width?: number; height?: number; error?: { message?: string } };
        if (!response.ok || !body.secure_url || !body.public_id) {
          setUploadError(`${file.name}: ${body.error?.message ?? "the upload failed."}`);
          continue;
        }
        added.push({ url: body.secure_url, alt: "", publicId: body.public_id, width: body.width, height: body.height });
      } catch {
        setUploadError(`${file.name}: couldn't reach the photo host. Check your connection.`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (added.length) setV((p) => ({ ...p, images: [...p.images, ...added].slice(0, 12) }));
    if (added.length) setSaved(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFields({});
    const payload = {
      ...v,
      ageMin: v.ageMin,
      ageMax: v.ageMax,
      highlights: toLines(text.highlights),
      playSteps: toLines(text.playSteps),
      boxContents: toLines(text.boxContents),
      safetyNotes: toLines(text.safetyNotes),
      specifications: textToSpecs(text.specifications),
      variants: v.variants.map((x) => ({ ...x, stock: Number(x.stock) || 0 })),
    };
    start(async () => {
      const res = await saveProductAction(payload);
      if (!res.ok) {
        setError(res.message);
        setFields(res.fields ?? {});
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setSaved(true);
      if (!v.id) router.replace(`/admin/products/${res.data.id}`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-gutter-md" noValidate>
      {error && (
        <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 type-body-md text-rose-900">
          <p className="type-label-lg">{error}</p>
          {Object.entries(fields).length > 0 && (
            <ul className="mt-1 list-disc pl-5 type-label-sm">
              {Object.entries(fields).map(([path, msgs]) => (
                <li key={path}>
                  {path}: {msgs[0]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Card title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Name" error={err("name")}>
              <input value={v.name} onChange={(e) => set("name", e.target.value)} className={fieldClass} maxLength={160} required />
            </Field>
          </div>
          <Field label="Web address (slug)" error={err("slug")} hint={`Leave empty to make one from the name. Shown as /shop/${v.slug || "…"}`}>
            <input value={v.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} className={fieldClass} placeholder="wooden-train-set" />
          </Field>
          <Field label="Status" error={err("status")} hint="Only Published toys appear in the shop.">
            <select value={v.status} onChange={(e) => set("status", e.target.value as ProductFormValues["status"])} className={fieldClass}>
              <option value="DRAFT">Draft (hidden)</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived (hidden)</option>
            </select>
          </Field>
          <Field label="Category" error={err("categoryId")}>
            <select value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} className={fieldClass} required>
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Brand (optional)">
            <select value={v.brandId} onChange={(e) => set("brandId", e.target.value)} className={fieldClass}>
              <option value="">No brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Age from (years)" error={err("ageMin")}>
            <input inputMode="numeric" value={v.ageMin ?? ""} onChange={(e) => set("ageMin", e.target.value === "" ? null : Number(e.target.value.replace(/\D/g, "")))} className={fieldClass} />
          </Field>
          <Field label="Age to (years)" error={err("ageMax")}>
            <input inputMode="numeric" value={v.ageMax ?? ""} onChange={(e) => set("ageMax", e.target.value === "" ? null : Number(e.target.value.replace(/\D/g, "")))} className={fieldClass} />
          </Field>
          <Field label="Amazon ASIN (optional)" error={err("amazonAsin")} hint="The 10-character code in the listing's amazon.in/dp/… link. “Buy on Amazon” opens it.">
            <input value={v.amazonAsin} onChange={(e) => set("amazonAsin", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} className={`${fieldClass} font-mono tracking-wide`} maxLength={10} placeholder="B0CSP3FLHN" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Short description" error={err("shortDescription")} hint="One line shown on cards.">
              <input value={v.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} className={fieldClass} maxLength={240} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Description" error={err("description")}>
              <textarea value={v.description} onChange={(e) => set("description", e.target.value)} rows={5} className={fieldClass} maxLength={5000} />
            </Field>
          </div>
        </div>
      </Card>

      <Card
        title="Options, prices and stock"
        action={
          <button type="button" onClick={() => set("variants", [...v.variants, { sku: "", name: "", mrp: "", price: "", isActive: true, stock: 0 }])} className={buttonClass.secondary}>
            <Plus className="size-4" aria-hidden="true" /> Add option
          </button>
        }
      >
        <p className="mb-4 type-label-sm text-on-surface-variant">
          One row per option (size, colour…). Prices are in rupees. To change stock of an existing option use Inventory; stock here is only the opening count of a new option. Options can be switched off, not deleted, because past orders point to them.
        </p>
        <ul className="flex flex-col gap-4">
          {v.variants.map((variant, i) => (
            <li key={variant.id ?? `new-${i}`} className="grid gap-3 rounded-lg border border-outline-variant bg-surface-container-low p-3 sm:grid-cols-6">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="type-label-sm">SKU</span>
                <input value={variant.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} className={fieldClass} maxLength={60} />
                {err(`variants.${i}.sku`) && <span role="alert" className="type-label-sm text-rose-900">{err(`variants.${i}.sku`)}</span>}
              </label>
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="type-label-sm">Option name (optional)</span>
                <input value={variant.name} onChange={(e) => setVariant(i, { name: e.target.value })} className={fieldClass} placeholder="e.g. Large, Red" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="type-label-sm">MRP (₹)</span>
                <input inputMode="decimal" value={variant.mrp} onChange={(e) => setVariant(i, { mrp: e.target.value })} className={fieldClass} />
                {err(`variants.${i}.mrp`) && <span role="alert" className="type-label-sm text-rose-900">{err(`variants.${i}.mrp`)}</span>}
              </label>
              <label className="flex flex-col gap-1">
                <span className="type-label-sm">Price (₹)</span>
                <input inputMode="decimal" value={variant.price} onChange={(e) => setVariant(i, { price: e.target.value })} className={fieldClass} />
                {err(`variants.${i}.price`) && <span role="alert" className="type-label-sm text-rose-900">{err(`variants.${i}.price`)}</span>}
              </label>
              <div className="flex items-center justify-between gap-3 sm:col-span-6">
                <label className="flex items-center gap-2 type-label-lg">
                  <input type="checkbox" checked={variant.isActive} onChange={(e) => setVariant(i, { isActive: e.target.checked })} className="size-4 accent-primary" />
                  On sale
                </label>
                {variant.id ? (
                  <span className="type-label-sm text-on-surface-variant tabular-nums">{variant.stock} in stock (change it in Inventory)</span>
                ) : (
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 type-label-sm">
                      Opening stock
                      <input inputMode="numeric" value={variant.stock} onChange={(e) => setVariant(i, { stock: Number(e.target.value.replace(/\D/g, "")) })} className={`${fieldClass} w-24`} />
                    </label>
                    {v.variants.length > 1 && (
                      <button type="button" onClick={() => set("variants", v.variants.filter((_, j) => j !== i))} aria-label="Remove this option" className="rounded-full p-2 text-secondary hover:bg-rose-50">
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        {err("variants") && <p role="alert" className="mt-2 type-label-sm text-rose-900">{err("variants")}</p>}
      </Card>

      <Card
        title="Photos"
        action={
          <button type="button" onClick={() => set("images", [...v.images, { url: "", alt: "" }])} className={buttonClass.secondary}>
            <Plus className="size-4" aria-hidden="true" /> Add photo
          </button>
        }
      >
        <label className="mb-3 flex cursor-pointer flex-col items-center gap-1 rounded-md border border-dashed border-outline-variant bg-surface-container-low px-4 py-6 text-center">
          {uploading > 0 ? <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden="true" /> : <ImagePlus className="size-6 text-primary" aria-hidden="true" />}
          <span className="type-label-lg text-on-surface">{uploading > 0 ? "Uploading…" : "Choose photos to upload"}</span>
          <span className="type-label-sm text-on-surface-variant">JPG, PNG, WebP or AVIF, up to 10 MB each. The first photo is the main one.</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            className="sr-only"
            disabled={uploading > 0}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) void uploadFiles(files);
            }}
          />
        </label>
        {uploadError && <p role="alert" className="mb-3 type-label-sm text-rose-900">{uploadError}</p>}
        <p className="mb-4 type-label-sm text-on-surface-variant">You can also paste a link (https://… or /images/…) with “Add photo”.</p>
        {v.images.length === 0 ? (
          <p className="type-body-md text-on-surface-variant">No photos yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {v.images.map((image, i) => (
              <li key={image.id ?? `new-${i}`} className="grid items-start gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <div className="flex flex-col gap-1">
                  <input value={image.url} onChange={(e) => setImage(i, { url: e.target.value })} className={fieldClass} placeholder="https://…" aria-label={`Photo ${i + 1} link`} />
                  {err(`images.${i}.url`) && <span role="alert" className="type-label-sm text-rose-900">{err(`images.${i}.url`)}</span>}
                </div>
                <input value={image.alt} onChange={(e) => setImage(i, { alt: e.target.value })} className={fieldClass} placeholder="Describe the photo (for screen readers)" aria-label={`Photo ${i + 1} description`} />
                <div className="flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => set("images", move(v.images, i, i - 1))} aria-label="Move up" className="rounded-full p-2 hover:bg-surface-container disabled:opacity-30">↑</button>
                  <button type="button" disabled={i === v.images.length - 1} onClick={() => set("images", move(v.images, i, i + 1))} aria-label="Move down" className="rounded-full p-2 hover:bg-surface-container disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => set("images", v.images.filter((_, j) => j !== i))} aria-label="Remove photo" className="rounded-full p-2 text-secondary hover:bg-rose-50">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Product page details">
        <p className="mb-4 type-label-sm text-on-surface-variant">These fill the tabs on the product page. One item per line. Leave a box empty to hide that tab.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Highlights" hint="Short selling points (About tab).">
            <textarea value={text.highlights} onChange={(e) => setText({ ...text, highlights: e.target.value })} rows={5} className={fieldClass} />
          </Field>
          <Field label="Play guide steps" hint="One step per line (Play guide tab).">
            <textarea value={text.playSteps} onChange={(e) => setText({ ...text, playSteps: e.target.value })} rows={5} className={fieldClass} />
          </Field>
          <Field label="What's in the box" hint="One item per line.">
            <textarea value={text.boxContents} onChange={(e) => setText({ ...text, boxContents: e.target.value })} rows={5} className={fieldClass} />
          </Field>
          <Field label="Safety notes" hint="One note per line.">
            <textarea value={text.safetyNotes} onChange={(e) => setText({ ...text, safetyNotes: e.target.value })} rows={5} className={fieldClass} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Specifications" hint="One per line as “Label: value”, e.g. Material: Beechwood">
              <textarea value={text.specifications} onChange={(e) => setText({ ...text, specifications: e.target.value })} rows={5} className={fieldClass} />
            </Field>
          </div>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-outline-variant bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {saved && <span role="status" className="type-label-lg text-emerald-700">Saved</span>}
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : v.id ? "Save changes" : "Create toy"}
        </button>
      </div>
    </form>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="type-label-lg">{label}</span>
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
