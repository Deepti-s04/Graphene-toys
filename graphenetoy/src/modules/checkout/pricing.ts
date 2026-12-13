import {
  COD_FEE_PAISE,
  COD_MAX_ORDER_PAISE,
  FREE_SHIPPING_THRESHOLD_PAISE,
  SHIPPING_FEE_PAISE,
  type PaymentChoice,
} from "./constants";
import { bulkUnitPaise, tierFor, type BulkTier } from "@/modules/gifting/bulk";

// One pricing function for the whole checkout. The server calls it with prices it read
// from the database to create the order (RFC §6.5); the browser calls it only to show
// the same numbers before the order exists. Integer paise throughout (rule 4).
// Bulk discount (ADR-035): once the order has 10+ toys in total (any mix), every line is priced
// at that tier's bulk price (src/modules/gifting/bulk.ts), and tier 1+ ships free.

export type PricedLine = { unitPricePaise: number; quantity: number };

export type OrderTotals = {
  /** Lines at their regular selling price. */
  subtotalPaise: number;
  /** Bulk discount off the subtotal (0 below the first tier). */
  discountPaise: number;
  /** subtotal − discount: what the toys cost. Shipping and COD limits use this. */
  merchandisePaise: number;
  /** Total toys in the order, and the bulk tier they reach (null below the first). */
  units: number;
  bulkTier: BulkTier | null;
  shippingPaise: number;
  /** Gift packing chosen at checkout (ADR-038); 0 without it. Not discounted, not counted toward free shipping. */
  giftPackPaise: number;
  codFeePaise: number;
  /** Prices are tax-inclusive; GST split waits on RFC §17.1 #6. */
  taxPaise: number;
  totalPaise: number;
  /** Whether cash on delivery may be chosen for this order. */
  codAllowed: boolean;
};

export function priceOrder(lines: PricedLine[], payment: PaymentChoice | null, giftPackPaise = 0): OrderTotals {
  const units = lines.reduce((sum, line) => sum + line.quantity, 0);
  const bulkTier = tierFor(units);
  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
  const discountPaise = bulkTier
    ? lines.reduce((sum, line) => sum + (line.unitPricePaise - bulkUnitPaise(line.unitPricePaise, units)) * line.quantity, 0)
    : 0;
  const merchandisePaise = subtotalPaise - discountPaise;
  const shippingPaise =
    merchandisePaise === 0 || bulkTier || merchandisePaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : SHIPPING_FEE_PAISE;
  const codAllowed = merchandisePaise > 0 && merchandisePaise + shippingPaise + giftPackPaise <= COD_MAX_ORDER_PAISE;
  const codFeePaise = payment === "COD" ? COD_FEE_PAISE : 0;
  return {
    subtotalPaise,
    discountPaise,
    merchandisePaise,
    units,
    bulkTier,
    shippingPaise,
    giftPackPaise,
    codFeePaise,
    taxPaise: 0,
    totalPaise: merchandisePaise + shippingPaise + giftPackPaise + codFeePaise,
    codAllowed,
  };
}
