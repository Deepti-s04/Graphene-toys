"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { bulkProductsAction } from "@/app/admin/actions";
import type { BulkResult } from "@/modules/admin/bulk";

import { ProductStatusButton } from "./product-status";
import { Badge, Table, buttonClass, fieldClass, td } from "./ui";

export type ProductRow = {
  id: string;
  name: string;
  image: string | null;
  category: string;
  priceLabel: string;
  stock: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
};

type Filters = { q?: string; status?: string; stock?: string; categoryId?: string; attention?: string };

/**
 * The product list with tick boxes and a bulk toolbar. Ticking rows and pressing an action
 * changes them all at once; "Select all N matching" applies it to everything the current
 * filters show, across pages.
 */
export function ProductTable({
  rows,
  total,
  filters,
  categories,
}: {
  rows: ProductRow[];
  total: number;
  filters: Filters;
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string; detail?: string[] } | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");

  const pageIds = rows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const count = allMatching ? total : picked.size;

  function toggle(id: string) {
    setAllMatching(false);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function togglePage() {
    setAllMatching(false);
    setPicked(allOnPage ? new Set() : new Set(pageIds));
  }
  function clear() {
    setPicked(new Set());
    setAllMatching(false);
  }

  function run(op: Record<string, unknown>, label: string) {
    setMessage(null);
    start(async () => {
      const scope = allMatching ? { filters } : { ids: [...picked] };
      const res = await bulkProductsAction({ scope, op });
      if (!res.ok) return setMessage({ tone: "bad", text: res.message });
      const data: BulkResult = res.data;
      setMessage({
        tone: data.updated > 0 ? "ok" : "bad",
        text: `${label}: ${data.updated} toy${data.updated === 1 ? "" : "s"} updated${data.skipped.length ? `, ${data.skipped.length} skipped` : ""}.`,
        detail: data.skipped.slice(0, 12).map((s) => `${s.name}: ${s.reason}`),
      });
      clear();
      router.refresh();
    });
  }

  return (
    <>
      {message && (
        <div role="status" className={`rounded-xl px-4 py-3 type-body-md ${message.tone === "ok" ? "bg-emerald-50 text-emerald-950" : "bg-rose-50 text-rose-950"}`}>
          <p className="type-label-lg">{message.text}</p>
          {message.detail && message.detail.length > 0 && (
            <ul className="mt-1 list-disc pl-5 type-label-sm">
              {message.detail.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Table head={["", "Toy", "Category", "Price", "Stock", "Status", ""]}>
        {rows.map((p) => (
          <tr key={p.id} className="motion-state-change hover:bg-surface-container-low">
            <td className={`${td} w-10`}>
              <input type="checkbox" checked={allMatching || picked.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} className="size-4 accent-primary" />
            </td>
            <td className={td}>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image ? <img src={p.image} alt="" className="size-10 shrink-0 rounded-md bg-surface-container object-cover" /> : <span className="size-10 shrink-0 rounded-md bg-amber-100" aria-hidden="true" />}
                <Link href={`/admin/products/${p.id}`} className="type-label-lg hover:text-primary hover:underline">
                  {p.name}
                </Link>
              </div>
            </td>
            <td className={td}>{p.category}</td>
            <td className={`${td} whitespace-nowrap tabular-nums`}>{p.priceLabel}</td>
            <td className={td}>
              <Badge tone={p.stock === 0 ? "bad" : p.stock <= 5 ? "warn" : "good"}>{p.stock === 0 ? "Sold out" : p.stock}</Badge>
            </td>
            <td className={td}>
              <Badge tone={p.status === "PUBLISHED" ? "good" : p.status === "DRAFT" ? "warn" : "neutral"}>{p.status.toLowerCase()}</Badge>
            </td>
            <td className={`${td} text-right`}>
              <div className="flex items-center justify-end gap-2">
                <Link href={`/admin/products/${p.id}`} className={buttonClass.secondary}>
                  Edit
                </Link>
                <ProductStatusButton productId={p.id} status={p.status} />
              </div>
            </td>
          </tr>
        ))}
      </Table>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 type-label-lg">
          <input type="checkbox" checked={allOnPage} onChange={togglePage} className="size-4 accent-primary" /> Select all on this page
        </label>
      </div>

      {count > 0 && (
        <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-lg" role="region" aria-label="Bulk actions">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="type-label-lg">
              {count} selected
              {!allMatching && allOnPage && total > rows.length && (
                <button type="button" onClick={() => setAllMatching(true)} className="ml-3 text-primary underline-offset-2 hover:underline">
                  Select all {total} matching these filters
                </button>
              )}
            </p>
            <button type="button" onClick={clear} className="type-label-lg text-on-surface-variant hover:underline">
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="type-label-sm text-on-surface-variant">Move to category</span>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${fieldClass} min-w-48 py-2`}>
                  <option value="">Choose…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" disabled={pending || !categoryId} onClick={() => run({ type: "category", categoryId }, "Category")} className={buttonClass.secondary}>
                Apply
              </button>
            </div>
            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="type-label-sm text-on-surface-variant">Price (₹)</span>
                <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="499" className={`${fieldClass} w-28 py-2`} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="type-label-sm text-on-surface-variant">MRP (₹, optional)</span>
                <input inputMode="decimal" value={mrp} onChange={(e) => setMrp(e.target.value)} placeholder="599" className={`${fieldClass} w-28 py-2`} />
              </label>
              <button
                type="button"
                disabled={pending || !price.trim()}
                onClick={() => run({ type: "price", sellingPaise: price, ...(mrp.trim() ? { mrpPaise: mrp } : {}) }, "Price")}
                className={buttonClass.secondary}
              >
                Set price
              </button>
            </div>
            <div className="flex items-end gap-2">
              <button type="button" disabled={pending} onClick={() => run({ type: "status", status: "PUBLISHED" }, "Publish")} className={buttonClass.primary}>
                Publish
              </button>
              <button type="button" disabled={pending} onClick={() => run({ type: "status", status: "DRAFT" }, "Move to drafts")} className={buttonClass.secondary}>
                Move to drafts
              </button>
              <button type="button" disabled={pending} onClick={() => run({ type: "status", status: "ARCHIVED" }, "Archive")} className={buttonClass.danger}>
                Archive
              </button>
            </div>
          </div>
          <p className="type-label-sm text-on-surface-variant">
            Publishing skips toys with no photo, no price (₹1), or still in “Uncategorised”. Price applies to every option of each toy.
          </p>
        </div>
      )}
    </>
  );
}
