import {
  COD_FEE_PAISE,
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
  shippingPaise: number;
  codFeePaise: number;
  /** Prices are tax-inclusive; GST split waits on RFC §17.1 #6. */
  taxPaise: number;
  totalPaise: number;
  /** Whether cash on delivery may be chosen for this order. */
  codAllowed: boolean;
};

export function priceOrder(lines: PricedLine[], payment: PaymentChoice | null): OrderTotals {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
  const shippingPaise =
    subtotalPaise === 0 || subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : SHIPPING_FEE_PAISE;
  const codAllowed = subtotalPaise > 0 && subtotalPaise + shippingPaise <= COD_MAX_ORDER_PAISE;
  const codFeePaise = payment === "COD" ? COD_FEE_PAISE : 0;
  return {
    subtotalPaise,
    shippingPaise,
    codFeePaise,
    taxPaise: 0,
    totalPaise: subtotalPaise + shippingPaise + codFeePaise,
    codAllowed,
  };
}
