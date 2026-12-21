import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminShell } from "@/components/admin/admin-nav";
import { prisma } from "@/lib/prisma";
import { awaitingPickupCount } from "@/modules/admin/shipments";
import { requireAdmin } from "@/server/authz";

// Admin area. Signed-in admins only (non-admins get a 404, so the area isn't revealed). The check
// is repeated in every page and Server Action; this layout is a convenience, not the boundary.
// Nothing here is cached or indexed (RFC §5.1, §11.1, §12).

export const metadata: Metadata = {
  title: { default: "Admin · Graphene Toys", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" aria-busy="true" />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  // Counts for the sidebar: orders waiting to be packed, and reviews posted this week.
  const [toPack, toCollect] = await Promise.all([prisma.order.count({ where: { status: "CONFIRMED" } }), awaitingPickupCount()]);
  return (
    <AdminShell name={session.user.name} email={session.user.email} badges={{ "/admin/orders": toPack, "/admin/shipments": toCollect }}>
      {children}
    </AdminShell>
  );
}
