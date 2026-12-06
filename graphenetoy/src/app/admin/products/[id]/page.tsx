import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Suspense } from "react";

import { ProductForm } from "@/components/admin/product-form";
import { PageHeader, buttonClass } from "@/components/admin/ui";
import { getFormOptions, getProductForEdit } from "@/modules/admin/products";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Edit toy" };

export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading…</p>}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: PageProps<"/admin/products/[id]">["params"] }) {
  await requireAdmin();
  const { id } = await params;
  const [product, { categories, brands }] = await Promise.all([getProductForEdit(id), getFormOptions()]);
  if (!product) notFound();
  return (
    <>
      <PageHeader
        title={product.name}
        description="Changes show in the shop as soon as you save."
        actions={
          product.status === "PUBLISHED" ? (
            <Link href={`/shop/${product.slug}`} className={buttonClass.secondary}>
              View in shop <ExternalLink className="size-4" aria-hidden="true" />
            </Link>
          ) : undefined
        }
      />
      <ProductForm key={product.id} initial={product} categories={categories} brands={brands} />
    </>
  );
}
