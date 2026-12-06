import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, Table, buttonClass, qs, td } from "@/components/admin/ui";
import { ProductStatusButton } from "@/components/admin/product-status";
import type { ProductStatus } from "@/generated/prisma/client";
import { formatInr } from "@/lib/money";
import { pageParam } from "@/modules/admin/guard";
import { listProductsForAdmin } from "@/modules/admin/products";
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
  const { rows, total, pages, counts } = await listProductsForAdmin({ q, status, page });
  const all = (counts.DRAFT ?? 0) + (counts.PUBLISHED ?? 0) + (counts.ARCHIVED ?? 0);

  return (
    <>
      <PageHeader
        title="Products"
        description={`${total} toy${total === 1 ? "" : "s"} in this view`}
        actions={
          <Link href="/admin/products/new" className={buttonClass.primary}>
            <Plus className="size-4" aria-hidden="true" /> Add toy
          </Link>
        }
      />
      <FilterTabs
        tabs={[
          { href: `/admin/products${qs({ q })}`, label: "All", active: !status, count: all },
          { href: `/admin/products${qs({ status: "PUBLISHED", q })}`, label: "Published", active: status === "PUBLISHED", count: counts.PUBLISHED ?? 0 },
          { href: `/admin/products${qs({ status: "DRAFT", q })}`, label: "Drafts", active: status === "DRAFT", count: counts.DRAFT ?? 0 },
          { href: `/admin/products${qs({ status: "ARCHIVED", q })}`, label: "Archived", active: status === "ARCHIVED", count: counts.ARCHIVED ?? 0 },
        ]}
      />
      <SearchBar action="/admin/products" q={q} placeholder="Toy name or SKU" keep={{ status }} />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No toys here">Add your first toy with the button above.</EmptyState>
        </div>
      ) : (
        <Table head={["Toy", "Category", "Price", "Stock", "Status", ""]}>
          {rows.map((p) => {
            const active = p.variants.filter((v) => v.isActive);
            const prices = active.map((v) => v.sellingPricePaise);
            const stock = p.variants.reduce((n, v) => n + Math.max(0, (v.inventory?.onHand ?? 0) - (v.inventory?.reserved ?? 0)), 0);
            return (
              <tr key={p.id} className="motion-state-change hover:bg-surface-container-low">
                <td className={td}>
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.images[0] ? <img src={p.images[0].imageUrl} alt="" className="size-10 shrink-0 rounded-md bg-surface-container object-cover" /> : <span className="size-10 shrink-0 rounded-md bg-amber-100" aria-hidden="true" />}
                    <Link href={`/admin/products/${p.id}`} className="type-label-lg hover:text-primary hover:underline">
                      {p.name}
                    </Link>
                  </div>
                </td>
                <td className={td}>{p.category.name}</td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>
                  {prices.length === 0 ? "—" : Math.min(...prices) === Math.max(...prices) ? formatInr(prices[0]) : `${formatInr(Math.min(...prices))}+`}
                </td>
                <td className={td}>
                  <Badge tone={stock === 0 ? "bad" : stock <= 5 ? "warn" : "good"}>{stock === 0 ? "Sold out" : stock}</Badge>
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
            );
          })}
        </Table>
      )}
      <Pagination page={page} pages={pages} href={(n) => `/admin/products${qs({ status, q, page: n })}`} />
    </>
  );
}
