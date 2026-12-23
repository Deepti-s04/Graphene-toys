import type { ReactNode } from "react";

import { StorefrontDataProvider } from "@/components/storefront/storefront-data";
import { getStorefrontData } from "@/modules/catalog/storefront";
import { EMPTY_STOREFRONT_DATA, type StorefrontData } from "@/modules/catalog/storefront-types";

/** The real catalogue behind the landing page, menus and footer. If the database can't be read, the site still loads (empty shelves). */
async function loadStorefrontData(): Promise<StorefrontData> {
  try {
    return await getStorefrontData();
  } catch (error) {
    console.error("[storefront] couldn't read the storefront data", error);
    return EMPTY_STOREFRONT_DATA;
  }
}

/**
 * Wraps only the pages that show the storefront header, menus and footer (shop, account…), so
 * admin, sign-in and API-style pages don't carry the catalogue in their HTML.
 */
export async function StorefrontShell({ children }: { children: ReactNode }) {
  const data = await loadStorefrontData();
  return <StorefrontDataProvider data={data}>{children}</StorefrontDataProvider>;
}
