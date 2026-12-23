import { StorefrontShell } from "@/components/storefront/storefront-shell";

export default function StoreLayout({ children }: LayoutProps<"/">) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
