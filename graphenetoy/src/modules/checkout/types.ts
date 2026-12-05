/** Result of placing an order. Online orders come back with what Razorpay Checkout needs. */
export type PlaceOrderResult =
  | { kind: "confirmed"; orderNumber: string }
  | {
      kind: "pay";
      orderNumber: string;
      razorpay: {
        keyId: string;
        orderId: string;
        amountPaise: number;
        currency: "INR";
        method: "upi" | "card" | "netbanking";
        prefill: { name: string; email?: string; contact: string };
      };
    };

export type VerifyPaymentResult =
  /** Captured and stock committed: the order is confirmed. */
  | { kind: "confirmed"; orderNumber: string }
  /** Authorized but not captured yet; the webhook will finish it. */
  | { kind: "processing"; orderNumber: string };
