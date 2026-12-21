import { Suspense } from "react";

import { AddAdminForm, RemoveAdminButton } from "@/components/admin/admin-team";
import { Badge, Card, PageHeader, Table, dateTime, td } from "@/components/admin/ui";
import { listAdmins } from "@/modules/admin/admins";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Admins" };

export default function AdminsPage() {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading admins…</p>}>
      <Admins />
    </Suspense>
  );
}

async function Admins() {
  const session = await requireAdmin();
  const admins = await listAdmins();
  return (
    <>
      <PageHeader
        title="Admins"
        description="People who can sign in to this admin area. Every admin has full access: orders, products, stock, coupons and other admins."
      />
      <Card title="Add an admin">
        <p className="mb-4 type-body-md text-on-surface-variant">
          They need a shopper account with a verified email first (they can sign up on the store). Then enter that email here.
        </p>
        <AddAdminForm />
      </Card>
      <Table head={["Name", "Email", "Joined", ""]}>
        {admins.map((a) => (
          <tr key={a.id}>
            <td className={td}>
              <span className="type-label-lg">{a.name}</span>
              {a.id === session.user.id && (
                <span className="ml-2">
                  <Badge tone="info">you</Badge>
                </span>
              )}
              {a.banned && (
                <span className="ml-2">
                  <Badge tone="bad">banned</Badge>
                </span>
              )}
            </td>
            <td className={td}>{a.email}</td>
            <td className={`${td} type-label-sm`}>{dateTime(a.createdAt)}</td>
            <td className={`${td} text-right`}>
              <div className="flex justify-end">
                <RemoveAdminButton userId={a.id} name={a.name} disabled={a.id === session.user.id} />
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
