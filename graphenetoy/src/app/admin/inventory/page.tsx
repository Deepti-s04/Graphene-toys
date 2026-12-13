import Link from "next/link";
import { Suspense } from "react";

import { Badge, EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, Table, dateTime, qs, td, Card } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { StockAdjuster } from "@/components/admin/stock-adjuster";
import { pageParam } from "@/modules/admin/guard";
import { LOW_STOCK, inventoryCounts, listInventory, recentMovements, type StockFilter } from "@/modules/admin/inventory";
import { getFormOptions } from "@/modules/admin/products";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Inventory" };

export default function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading stock…</p>}>
      <Inventory searchParams={searchParams} />
    </Suspense>
  );
}

async function Inventory({ searchParams }: { searchParams: PageProps<"/admin/inventory">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const filter = (["in", "low", "out"].includes(one(raw.filter) ?? "") ? one(raw.filter) : "all") as StockFilter;
  const q = one(raw.q)?.slice(0, 80);
  const page = pageParam(one(raw.page));
  const categoryId = one(raw.category)?.slice(0, 64);
  const st = one(raw.status);
  const status = (st === "PUBLISHED" || st === "DRAFT" ? st : undefined) as "PUBLISHED" | "DRAFT" | undefined;
  const [{ rows, total, pages }, movements, counts, options] = await Promise.all([
    listInventory({ q, filter, page, categoryId, status }),
    recentMovements(),
    inventoryCounts(),
    getFormOptions(),
  ]);
  const f = { q, category: categoryId, status };

  return (
    <>
      <PageHeader title="Inventory" description="Stock for every option of every toy. “Sellable” is on hand minus what open orders are holding." />
      <FilterTabs
        tabs={[
          { href: `/admin/inventory${qs({ ...f })}`, label: "All", active: filter === "all", count: counts.all },
          { href: `/admin/inventory${qs({ ...f, filter: "in" })}`, label: "In stock", active: filter === "in", count: counts.in },
          { href: `/admin/inventory${qs({ ...f, filter: "low" })}`, label: `Low (≤${LOW_STOCK})`, active: filter === "low", count: counts.low },
          { href: `/admin/inventory${qs({ ...f, filter: "out" })}`, label: "Out of stock", active: filter === "out", count: counts.out },
        ]}
      />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <SearchBar action="/admin/inventory" q={q} placeholder="Toy name or SKU" keep={{ filter: filter === "all" ? undefined : filter, category: categoryId, status }} />
        <FilterBar
          action="/admin/inventory"
          keep={{ q, filter: filter === "all" ? undefined : filter }}
          selects={[
            { name: "category", label: "Category", value: categoryId ?? "", options: [{ value: "", label: "All categories" }, ...options.categories.map((c) => ({ value: c.id, label: c.name }))] },
            { name: "status", label: "Visibility", value: status ?? "", options: [{ value: "", label: "Published and drafts" }, { value: "PUBLISHED", label: "Published only" }, { value: "DRAFT", label: "Drafts only" }] },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="Nothing matches">Try a different search or filter.</EmptyState>
        </div>
      ) : (
        <Table head={["Toy", "SKU", "On hand", "Held", "Sellable", ""]}>
          {rows.map((r) => {
            const sellable = r.onHand - r.reserved;
            const label = `${r.product}${r.variant ? ` ${r.variant}` : ""}`;
            return (
              <tr key={r.variantId} className="align-top">
                <td className={td}>
                  <Link href={`/shop/${r.slug}`} className="type-label-lg hover:text-primary hover:underline">
                    {r.product}
                  </Link>
                  <span className="block type-label-sm text-on-surface-variant">
                    {r.variant ?? "Standard"}
                    {r.status !== "PUBLISHED" ? ` · ${r.status.toLowerCase()}` : ""}
                    {!r.active ? " · inactive" : ""}
                  </span>
                </td>
                <td className={`${td} type-label-sm`}>{r.sku}</td>
                <td className={`${td} tabular-nums`}>{r.onHand}</td>
                <td className={`${td} tabular-nums`}>{r.reserved}</td>
                <td className={td}>
                  <Badge tone={sellable <= 0 ? "bad" : sellable <= LOW_STOCK ? "warn" : "good"}>{sellable <= 0 ? "Sold out" : sellable}</Badge>
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end">
                    <StockAdjuster variantId={r.variantId} onHand={r.onHand} reserved={r.reserved} label={label} />
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination page={page} pages={pages} href={(p) => `/admin/inventory${qs({ ...f, filter, page: p })}`} />
      <p className="type-label-sm text-on-surface-variant">{total} option{total === 1 ? "" : "s"} in this view.</p>

      <Card title="Recent stock changes">
        {movements.length === 0 ? (
          <p className="type-body-md text-on-surface-variant">No movements yet.</p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {movements.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                <span className={`w-12 type-label-lg tabular-nums ${m.delta < 0 ? "text-secondary" : "text-emerald-700"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                <span className="min-w-0 flex-1 truncate type-body-md">
                  {m.variant.product.name}
                  {m.variant.name ? ` · ${m.variant.name}` : ""}
                </span>
                <span className="type-label-sm text-on-surface-variant">{m.reason.replace(/_/g, " ")}</span>
                <span className="type-label-sm text-on-surface-variant">
                  {m.actor?.name ?? "system"} · {dateTime(m.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
