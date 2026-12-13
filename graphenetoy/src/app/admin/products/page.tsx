import { Download, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, buttonClass, qs } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { ImportCsv } from "@/components/admin/import-csv";
import { ProductTable } from "@/components/admin/product-table";
import type { ProductStatus } from "@/generated/prisma/client";
import { formatInr } from "@/lib/money";
import { pageParam } from "@/modules/admin/guard";
import { getFormOptions, listProductsForAdmin, productStockCounts, type ProductAttention, type ProductStockFilter } from "@/modules/admin/products";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading products…</p>}>
      <Products searchParams={searchParams} />
    </Suspense>
  );
}

async function Products({ searchParams }: { searchParams: PageProps<"/admin/products">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const s = one(raw.status);
  const status = (["DRAFT", "PUBLISHED", "ARCHIVED"].includes(s ?? "") ? s : undefined) as ProductStatus | undefined;
  const q = one(raw.q)?.slice(0, 80);
  const page = pageParam(one(raw.page));
  const st = one(raw.stock);
  const stock = (["in", "low", "out"].includes(st ?? "") ? st : undefined) as ProductStockFilter | undefined;
  const at = one(raw.attention);
  const attention = (["no-photo", "no-price", "no-description"].includes(at ?? "") ? at : undefined) as ProductAttention | undefined;
  const categoryId = one(raw.category)?.slice(0, 64);
  const [{ rows, total, pages, counts }, stockCounts, options] = await Promise.all([
    listProductsForAdmin({ q, status, page, stock, categoryId, attention }),
    productStockCounts(),
    getFormOptions(),
  ]);
  const f = { status, stock, category: categoryId, attention, q };
  const all = (counts.DRAFT ?? 0) + (counts.PUBLISHED ?? 0) + (counts.ARCHIVED ?? 0);

  return (
    <>
      <PageHeader
        title="Products"
        description={`${total} toy${total === 1 ? "" : "s"} in this view`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/admin/products/export${qs({ q, status, stock, category: categoryId, attention })}`} className={buttonClass.secondary}>
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </a>
            <ImportCsv />
            <Link href="/admin/products/new" className={buttonClass.primary}>
              <Plus className="size-4" aria-hidden="true" /> Add toy
            </Link>
          </div>
        }
      />
      <FilterTabs
        tabs={[
          { href: `/admin/products${qs({ ...f, status: undefined })}`, label: "All", active: !status, count: all },
          { href: `/admin/products${qs({ ...f, status: "PUBLISHED" })}`, label: "Published", active: status === "PUBLISHED", count: counts.PUBLISHED ?? 0 },
          { href: `/admin/products${qs({ ...f, status: "DRAFT" })}`, label: "Drafts", active: status === "DRAFT", count: counts.DRAFT ?? 0 },
          { href: `/admin/products${qs({ ...f, status: "ARCHIVED" })}`, label: "Archived", active: status === "ARCHIVED", count: counts.ARCHIVED ?? 0 },
        ]}
      />
      <FilterTabs
        tabs={[
          { href: `/admin/products${qs({ ...f, stock: undefined })}`, label: "Any stock", active: !stock },
          { href: `/admin/products${qs({ ...f, stock: "in" })}`, label: "In stock", active: stock === "in", count: stockCounts.in },
          { href: `/admin/products${qs({ ...f, stock: "low" })}`, label: "Low stock (≤5)", active: stock === "low", count: stockCounts.low },
          { href: `/admin/products${qs({ ...f, stock: "out" })}`, label: "Out of stock", active: stock === "out", count: stockCounts.out },
        ]}
      />
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <SearchBar action="/admin/products" q={q} placeholder="Toy name or SKU" keep={{ status, stock, category: categoryId, attention }} />
        <FilterBar
          action="/admin/products"
          keep={{ q, status, stock }}
          selects={[
            { name: "category", label: "Category", value: categoryId ?? "", options: [{ value: "", label: "All categories" }, ...options.categories.map((c) => ({ value: c.id, label: c.name }))] },
            {
              name: "attention",
              label: "Needs work",
              value: attention ?? "",
              options: [
                { value: "", label: "Everything" },
                { value: "no-photo", label: "No photo" },
                { value: "no-price", label: "Price not set (₹1)" },
                { value: "no-description", label: "No description" },
              ],
            },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No toys here">Nothing matches these filters. Clear them, or add a toy with the button above.</EmptyState>
        </div>
      ) : (
        <ProductTable
          total={total}
          filters={{ q, status, stock, categoryId, attention }}
          categories={options.categories}
          rows={rows.map((p) => {
            const prices = p.variants.filter((v) => v.isActive).map((v) => v.sellingPricePaise);
            return {
              id: p.id,
              name: p.name,
              image: p.images[0]?.imageUrl ?? null,
              category: p.category.name,
              priceLabel: prices.length === 0 ? "—" : Math.min(...prices) === Math.max(...prices) ? formatInr(prices[0]) : `${formatInr(Math.min(...prices))}+`,
              stock: p.variants.reduce((n, v) => n + Math.max(0, (v.inventory?.onHand ?? 0) - (v.inventory?.reserved ?? 0)), 0),
              status: p.status,
            };
          })}
        />
      )}
      <Pagination page={page} pages={pages} href={(n) => `/admin/products${qs({ ...f, page: n })}`} />
    </>
  );
}
