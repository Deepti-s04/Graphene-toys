"use client";

import { createContext, use, type ReactNode } from "react";

import { EMPTY_STOREFRONT_DATA, type StorefrontData } from "@/modules/catalog/storefront-types";

// The real catalogue data behind the landing page, header menus and footer (read once on the server,
// see modules/catalog/storefront.ts). Provided by the (store) and account layouts (StorefrontShell), so those pages and the header share it.

const StorefrontDataContext = createContext<StorefrontData>(EMPTY_STOREFRONT_DATA);

export function StorefrontDataProvider({ data, children }: { data: StorefrontData; children: ReactNode }) {
  return <StorefrontDataContext value={data}>{children}</StorefrontDataContext>;
}

export function useStorefrontData(): StorefrontData {
  return use(StorefrontDataContext);
}
