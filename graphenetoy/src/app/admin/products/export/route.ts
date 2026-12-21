import { prisma } from "@/lib/prisma";
import { toCsv } from "@/modules/admin/csv";
import { CSV_COLUMNS } from "@/modules/admin/bulk";
import { PLACEHOLDER_DESCRIPTION, productWhere, type ProductAttention, type ProductStockFilter } from "@/modules/admin/products";
import { getSession, isAdmin } from "@/server/authz";

// GET /admin/products/export: the products (one row per option) as a CSV the client can edit
// in Excel and upload again. Same filters as the product list. Admin only.

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Sign in first.", { status: 401 });
  if (!isAdmin(session)) return new Response("Not found.", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const pick = <T extends string>(name: string, allowed: readonly T[]) => (allowed as readonly string[]).includes(sp.get(name) ?? "") ? (sp.get(name) as T) : undefined;
  const where = await productWhere({
    q: sp.get("q")?.trim().slice(0, 80) || undefined,
    status: pick("status", ["DRAFT", "PUBLISHED", "ARCHIVED"] as const),
    stock: pick<ProductStockFilter>("stock", ["in", "low", "out"]),
    categoryId: sp.get("category")?.slice(0, 64) || undefined,
    attention: pick<ProductAttention>("attention", ["no-photo", "no-price", "no-description"]),
  });

  const products = await prisma.product.findMany({
    where,
    orderBy: { name: "asc" },
    take: 5000,
    select: {
      name: true,
      status: true,
      description: true,
      amazonAsin: true,
      ageMin: true,
      ageMax: true,
      category: { select: { slug: true } },
      variants: { orderBy: { createdAt: "asc" }, select: { sku: true, mrpPaise: true, sellingPricePaise: true, inventory: { select: { onHand: true, reserved: true } } } },
    },
  });
  const rupees = (paise: number) => (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));
  const rows: (string | number | null)[][] = [[...CSV_COLUMNS]];
  for (const p of products) {
    for (const v of p.variants) {
      rows.push([
        v.sku,
        p.name,
        p.category.slug,
        rupees(v.sellingPricePaise),
        rupees(v.mrpPaise),
        p.status,
        p.description === PLACEHOLDER_DESCRIPTION ? "" : p.description,
        p.ageMin,
        p.ageMax,
        v.inventory?.onHand ?? 0,
        p.amazonAsin ?? "",
      ]);
    }
  }
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="graphene-toys-products-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
