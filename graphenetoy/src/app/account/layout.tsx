import { StorefrontShell } from "@/components/storefront/storefront-shell";

// The header and footer need the (cached) catalogue before they can render, so navigation into
// these pages may wait for it instead of showing a placeholder shell.
export const instant = false;

// The account pages use the storefront header and footer, so they need the same catalogue data.
export default function AccountLayout({ children }: LayoutProps<"/">) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
