import {
  COD_ADVANCE_PERCENT,
  COD_FEE_PAISE,
  MIN_ONLINE_CHARGE_PAISE,
  COD_MAX_ORDER_PAISE,
  FREE_SHIPPING_THRESHOLD_PAISE,
  SHIPPING_FEE_PAISE,
  type PaymentChoice,
} from "./constants";

// One pricing function for the whole checkout. The server calls it with prices it read
// from the database to create the order (RFC §6.5); the browser calls it only to show
// the same numbers before the order exists. Integer paise throughout (rule 4).

export type PricedLine = { unitPricePaise: number; quantity: number };

export type OrderTotals = {
  subtotalPaise: number;
  /** Coupon discount taken off the items subtotal. */
  discountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  /** Prices are tax-inclusive; GST split waits on RFC §17.1 #6. */
  taxPaise: number;
  totalPaise: number;
  /** COD only: paid online now. 0 for online orders, and for COD when the advance is off. */
  advancePaise: number;
  /** What the shopper pays on delivery (COD). 0 for online orders. */
  dueOnDeliveryPaise: number;
  /** Whether cash on delivery may be chosen for this order. */
  codAllowed: boolean;
};

/** `discountPaise` is the coupon's discount, already worked out by the coupon rules. */
export function priceOrder(
  lines: PricedLine[],
  payment: PaymentChoice | null,
  discountPaise = 0,
  /** COD takes an online advance. Off only when online payment can't run (local development). */
  codAdvance = true,
): OrderTotals {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
  const shippingPaise =
    subtotalPaise === 0 || subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : SHIPPING_FEE_PAISE;
  const discount = Math.min(Math.max(0, discountPaise), subtotalPaise);
  const codAllowed = subtotalPaise > 0 && subtotalPaise - discount + shippingPaise <= COD_MAX_ORDER_PAISE;
  const codFeePaise = payment === "COD" ? COD_FEE_PAISE : 0;
  const totalPaise = subtotalPaise - discount + shippingPaise + codFeePaise;
  const advancePaise =
    payment === "COD" && codAdvance && totalPaise > 0
      ? Math.min(totalPaise, Math.max(MIN_ONLINE_CHARGE_PAISE, Math.ceil((totalPaise * COD_ADVANCE_PERCENT) / 100)))
      : 0;
  return {
    subtotalPaise,
    discountPaise: discount,
    shippingPaise,
    codFeePaise,
    taxPaise: 0,
    totalPaise,
    advancePaise,
    dueOnDeliveryPaise: payment === "COD" ? totalPaise - advancePaise : 0,
    codAllowed,
  };
}
