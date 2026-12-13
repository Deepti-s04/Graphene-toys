/**
 * Checkout policy (ADR-016, owner decisions on RFC §17.1 #1, #2, #4). Shared by server
 * and browser code; the server's numbers are the ones that count.
 */

/** Orders at or above this subtotal ship free (the storefront's "Free shipping over ₹999"). */
export const FREE_SHIPPING_THRESHOLD_PAISE = 99_900;
/** Flat shipping below the threshold, until live Delhivery rates are wired. */
export const SHIPPING_FEE_PAISE = 7_900;
/** Cash-on-delivery handling fee. */
export const COD_FEE_PAISE = 4_900;
/** Share of a COD order (items, shipping and fee) paid online up front. The rest is paid on delivery. */
export const COD_ADVANCE_PERCENT = 10;
/** Razorpay's smallest charge, so tiny orders still pay at least this up front. */
export const MIN_ONLINE_CHARGE_PAISE = 100;
/** COD is offered only when subtotal + shipping is at most this. */
export const COD_MAX_ORDER_PAISE = 500_000;
/** How long stock is held for an unpaid online order. */
export const RESERVATION_MINUTES = 15;

/** Payment choices shown at checkout. The first three go through Razorpay. */
export const PAYMENT_CHOICES = ["UPI", "CARD", "NETBANKING", "COD"] as const;
export type PaymentChoice = (typeof PAYMENT_CHOICES)[number];

/** Razorpay Checkout `prefill.method` for each online choice. */
export const RAZORPAY_METHOD: Record<Exclude<PaymentChoice, "COD">, "upi" | "card" | "netbanking"> = {
  UPI: "upi",
  CARD: "card",
  NETBANKING: "netbanking",
};

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;
export type IndianState = (typeof INDIAN_STATES)[number];

/** Maps a provider's state name ("NCT of Delhi", "Orissa") onto INDIAN_STATES. */
export function matchIndianState(name: string | undefined | null): IndianState | undefined {
  if (!name) return undefined;
  const clean = name.toLowerCase().replace(/^nct of /, "").replace(/&/g, "and").replace(/\s+/g, " ").trim();
  const aliases: Record<string, IndianState> = {
    orissa: "Odisha",
    pondicherry: "Puducherry",
    "national capital territory of delhi": "Delhi",
    "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
    "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  };
  return aliases[clean] ?? INDIAN_STATES.find((state) => state.toLowerCase() === clean);
}
