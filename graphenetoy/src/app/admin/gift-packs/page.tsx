import { Suspense } from "react";

import { GiftOptionEditor } from "@/components/admin/gift-option-editor";
import { NewGiftOption } from "@/components/admin/new-gift-option";
import { Card, PageHeader, Table } from "@/components/admin/ui";
import { giftStockSummary, listGiftOptionsForAdmin } from "@/modules/admin/gift-options";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Gift packs" };

export default function GiftPacksPage() {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading gift packs…</p>}>
      <GiftPacks />
    </Suspense>
  );
}

async function GiftPacks() {
  await requireAdmin();
  const [groups, summary] = await Promise.all([listGiftOptionsForAdmin(), giftStockSummary()]);

  return (
    <>
      <PageHeader
        title="Gift packs"
        description="Boxes, bags, fillers, treats and extras shoppers can add at checkout. Set the price and, if you want it counted, the stock. A sold-out option can't be chosen."
        actions={<NewGiftOption />}
      />
      <p className="type-label-lg text-on-surface-variant">
        {summary.active} of {summary.total} shown at checkout
        {summary.soldOut > 0 ? ` · ${summary.soldOut} sold out` : ""}
        {summary.low > 0 ? ` · ${summary.low} running low` : ""}
      </p>
      {groups.map((group) => (
        <Card key={group.key} title={group.title}>
          {group.options.length === 0 ? (
            <p className="type-body-md text-on-surface-variant">Nothing here yet. Use “Add an option”.</p>
          ) : (
            <Table head={["Option", "Price", "Stock", "Checkout", ""]}>
              {group.options.map((option) => (
                <GiftOptionEditor key={option.id} option={option} />
              ))}
            </Table>
          )}
        </Card>
      ))}
    </>
  );
}
