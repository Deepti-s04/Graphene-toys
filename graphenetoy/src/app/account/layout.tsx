import { StorefrontShell } from "@/components/storefront/storefront-shell";

// The account pages use the storefront header and footer, so they need the same catalogue data.
export default function AccountLayout({ children }: LayoutProps<"/">) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
