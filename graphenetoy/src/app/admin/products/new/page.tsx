import { Suspense } from "react";

import { EMPTY_PRODUCT, ProductForm } from "@/components/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { getFormOptions } from "@/modules/admin/products";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Add toy" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading…</p>}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  await requireAdmin();
  const { categories, brands } = await getFormOptions();
  return (
    <>
      <PageHeader title="Add a toy" description="Saved as a draft until you publish it." />
      <ProductForm initial={EMPTY_PRODUCT} categories={categories} brands={brands} />
    </>
  );
}
