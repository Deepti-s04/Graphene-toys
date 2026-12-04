// Money is integer paise plus a currency code (RFC §6.5, §7). Never floats.

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Formats integer paise as rupees, e.g. 149900 -> "₹1,499". Display only. */
export function formatInr(paise: number): string {
  return inr.format(paise / 100);
}
