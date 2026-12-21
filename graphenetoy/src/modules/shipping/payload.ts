// Builds the "create shipment" request for Delhivery's B2C API (RFC §6.7). Pure: no network, no
// database, so it is easy to test and the dry run can show exactly what would be sent.
//
// Field names follow Delhivery's documented create-order format (POST /api/cmu/create.json with
// `format=json&data=<this object>`). Confirm them against the API Platform sandbox request
// before the first live shipment; every field is built in one place (`buildShipment`).

export type ParcelSize = { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number };

export type ShipmentOrder = {
  orderNumber: string;
  paymentMethod: "COD" | "ONLINE";
  totalPaise: number;
  /** COD orders: the part already paid online. The rest is collected at the door. */
  advancePaise: number;
  items: { name: string; quantity: number }[];
  address: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    pincode: string;
  };
};

export type DelhiveryShipment = {
  name: string;
  add: string;
  pin: string;
  city: string;
  state: string;
  country: "India";
  phone: string;
  order: string;
  payment_mode: "COD" | "Prepaid";
  cod_amount: string;
  total_amount: string;
  products_desc: string;
  quantity: string;
  weight: string;
  shipment_length: string;
  shipment_width: string;
  shipment_height: string;
  shipping_mode: "Surface";
  address_type: "";
};

export type ShipmentRequest = { shipments: [DelhiveryShipment]; pickup_location: { name: string } };

export type BuiltShipment = { request: ShipmentRequest; warnings: string[]; codAmountPaise: number };

/** Delhivery rejects & # % ; \ in names and addresses, so they become spaces. */
export function clean(text: string): string {
  return text.replace(/[&#%;\\]/g, " ").replace(/\s+/g, " ").trim();
}

const rupees = (paise: number) => (paise / 100).toFixed(2);

export class ShipmentPayloadError extends Error {}

export function buildShipment(order: ShipmentOrder, pickupName: string, parcel: ParcelSize): BuiltShipment {
  const warnings: string[] = [];
  const a = order.address;

  const phone = a.phone.replace(/\D/g, "").slice(-10);
  if (phone.length !== 10) throw new ShipmentPayloadError("The delivery phone number isn't a valid 10-digit number.");
  if (!/^[1-9]\d{5}$/.test(a.pincode)) throw new ShipmentPayloadError("The delivery PIN code isn't valid.");
  if (!a.fullName.trim() || !a.line1.trim() || !a.city.trim() || !a.state.trim()) {
    throw new ShipmentPayloadError("The delivery address is missing a name, street, city or state.");
  }
  if (order.items.length === 0) throw new ShipmentPayloadError("The order has no items.");
  if (!pickupName.trim()) throw new ShipmentPayloadError("No pickup location is configured (DELHIVERY_PICKUP_LOCATION_NAME).");

  const addressLine = clean([a.line1, a.line2, a.landmark ? `Landmark ${a.landmark}` : null].filter(Boolean).join(", "));
  if (addressLine.length > 200) warnings.push("The address is long; Delhivery may shorten it on the label.");

  const dueOnDeliveryPaise = order.paymentMethod === "COD" ? Math.max(0, order.totalPaise - order.advancePaise) : 0;
  const paymentMode = order.paymentMethod === "COD" && dueOnDeliveryPaise > 0 ? "COD" : "Prepaid";
  if (order.paymentMethod === "COD" && dueOnDeliveryPaise === 0) {
    warnings.push("This cash-on-delivery order is already fully paid, so it is sent as Prepaid.");
  }

  const description = clean(order.items.map((item) => `${item.name} x${item.quantity}`).join(", ")).slice(0, 200);
  const quantity = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    codAmountPaise: paymentMode === "COD" ? dueOnDeliveryPaise : 0,
    warnings,
    request: {
      shipments: [
        {
          name: clean(a.fullName),
          add: addressLine,
          pin: a.pincode,
          city: clean(a.city),
          state: clean(a.state),
          country: "India",
          phone,
          order: order.orderNumber,
          payment_mode: paymentMode,
          cod_amount: paymentMode === "COD" ? rupees(dueOnDeliveryPaise) : "0",
          total_amount: rupees(order.totalPaise),
          products_desc: description,
          quantity: String(quantity),
          weight: String(parcel.weightGrams),
          shipment_length: String(parcel.lengthCm),
          shipment_width: String(parcel.widthCm),
          shipment_height: String(parcel.heightCm),
          shipping_mode: "Surface",
          address_type: "",
        },
      ],
      pickup_location: { name: pickupName },
    },
  };
}
