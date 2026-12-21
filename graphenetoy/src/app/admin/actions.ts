"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { adminAction } from "@/modules/admin/guard";
import { couponInputSchema } from "@/modules/admin/coupon-schema";
import { deleteCoupon, saveCoupon, setCouponActive } from "@/modules/admin/coupons";
import { addAdmin, removeAdmin } from "@/modules/admin/admins";
import { giftOptionInputSchema, saveGiftOption } from "@/modules/admin/gift-options";
import { requestPickupForWaiting, type PickupResult } from "@/modules/shipping/pickup";
import { createShipmentForOrder, type ShipmentResult } from "@/modules/shipping/service";
import { syncOpenShipments, syncOrderShipments, type SyncResult } from "@/modules/shipping/tracking";
import { applyBulk, importProductsCsv, type BulkOp, type BulkResult, type ImportReport } from "@/modules/admin/bulk";
import { adjustStock } from "@/modules/admin/inventory";
import { changeOrderStatus } from "@/modules/admin/orders";
import { productInputSchema } from "@/modules/admin/product-schema";
import { saveProduct, setProductStatus } from "@/modules/admin/products";
import { setReviewStatus } from "@/modules/admin/reviews";
import { AppError } from "@/server/api/errors";
import { createUploadSignature, type UploadSignature } from "@/server/providers/cloudinary";
import type { ActionResult } from "@/server/api/action";
import { parseOrThrow } from "@/server/api/validate";

// Admin mutations. Each one re-checks that the caller is an admin (adminAction), validates
// its input with Zod, and writes an AuditLog row in the same transaction as the change.

const id = z.string().min(1).max(64);

export async function changeOrderStatusAction(input: unknown): Promise<ActionResult<{ status: string }>> {
  return adminAction("order.status", async (adminId) => {
    const data = parseOrThrow(
      z.object({
        orderId: id,
        to: z.enum(["PROCESSING", "READY_TO_SHIP", "SHIPPED", "DELIVERED", "CANCELLED"]),
        reason: z.string().trim().max(300).optional(),
      }),
      input,
    );
    const result = await changeOrderStatus(data.orderId, data.to, adminId, data.reason);
    revalidatePath("/admin", "layout");
    return result;
  });
}

export async function adjustStockAction(input: unknown): Promise<ActionResult<{ onHand: number }>> {
  return adminAction("inventory.adjust", async (adminId) => {
    const data = parseOrThrow(
      z.object({
        variantId: id,
        mode: z.enum(["set", "add"]),
        quantity: z.coerce.number().int().min(-100_000).max(100_000),
        reason: z.enum(["stocktake", "restock", "damaged", "lost", "returned", "correction"]),
        notes: z.string().trim().max(300).optional(),
      }),
      input,
    );
    if (data.mode === "set" && data.quantity < 0) {
      throw new AppError("VALIDATION_ERROR", "Stock can't be negative.");
    }
    const result = await adjustStock(data, adminId);
    revalidatePath("/admin", "layout");
    return result;
  });
}

export async function setReviewStatusAction(input: unknown): Promise<ActionResult<{ status: string }>> {
  return adminAction("review.status", async (adminId) => {
    const data = parseOrThrow(z.object({ reviewId: id, status: z.enum(["PUBLISHED", "HIDDEN"]) }), input);
    const result = await setReviewStatus(data.reviewId, data.status, adminId);
    revalidatePath("/admin/reviews");
    revalidatePath(`/shop/${result.slug}`);
    return { status: result.status };
  });
}

export async function saveProductAction(input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  return adminAction("product.save", async (adminId) => {
    const data = parseOrThrow(productInputSchema, input);
    const result = await saveProduct(data, adminId);
    revalidatePath("/admin/products");
    return result;
  });
}

export async function setProductStatusAction(input: unknown): Promise<ActionResult<{ status: string }>> {
  return adminAction("product.status", async (adminId) => {
    const data = parseOrThrow(z.object({ productId: id, status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }), input);
    const result = await setProductStatus(data.productId, data.status, adminId);
    revalidatePath("/admin/products");
    return result;
  });
}

/** A short-lived signature so the admin's browser can upload a photo straight to Cloudinary. */
export async function signImageUploadAction(): Promise<ActionResult<UploadSignature>> {
  return adminAction("image.sign", async () => {
    const signature = createUploadSignature();
    if (!signature) throw new AppError("SERVICE_UNAVAILABLE", "Photo upload isn't set up yet. Add the Cloudinary keys, or paste a photo link.");
    return signature;
  });
}

const filtersSchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  stock: z.enum(["in", "low", "out"]).optional(),
  categoryId: z.string().max(64).optional(),
  attention: z.enum(["no-photo", "no-price", "no-description"]).optional(),
});
const rupeesToPaise = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount like 499 or 499.50.")
  .transform((v) => Math.round(Number(v) * 100))
  .refine((paise) => paise > 0, "A price must be above ₹0.");

const bulkSchema = z.object({
  scope: z.union([z.object({ ids: z.array(id).min(1).max(100) }), z.object({ filters: filtersSchema })]),
  op: z.discriminatedUnion("type", [
    z.object({ type: z.literal("category"), categoryId: id }),
    z.object({ type: z.literal("status"), status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }),
    z.object({ type: z.literal("price"), sellingPaise: rupeesToPaise, mrpPaise: rupeesToPaise.optional() }),
  ]),
});

/** One change applied to many toys: the ones ticked in the list, or everything matching the filters. */
export async function bulkProductsAction(input: unknown): Promise<ActionResult<BulkResult>> {
  return adminAction("product.bulk", async (adminId) => {
    const data = parseOrThrow(bulkSchema, input);
    const result = await applyBulk(data.scope, data.op as BulkOp, adminId);
    revalidatePath("/admin/products");
    revalidatePath("/admin/inventory");
    return result;
  });
}

/** CSV import. `apply: false` checks the file and reports what would change without saving. */
export async function importProductsAction(input: unknown): Promise<ActionResult<ImportReport>> {
  return adminAction("product.import", async (adminId) => {
    const data = parseOrThrow(z.object({ text: z.string().min(1).max(2_000_000), apply: z.boolean() }), input);
    const report = await importProductsCsv(data.text, data.apply, adminId);
    if (data.apply) {
      revalidatePath("/admin/products");
      revalidatePath("/admin/inventory");
    }
    return report;
  });
}

export async function saveCouponAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return adminAction("coupon.save", async (adminId) => {
    const result = await saveCoupon(parseOrThrow(couponInputSchema, input), adminId);
    revalidatePath("/admin/coupons");
    return result;
  });
}

export async function setCouponActiveAction(input: unknown): Promise<ActionResult<{ isActive: boolean }>> {
  return adminAction("coupon.active", async (adminId) => {
    const data = parseOrThrow(z.object({ couponId: id, isActive: z.boolean() }), input);
    const result = await setCouponActive(data.couponId, data.isActive, adminId);
    revalidatePath("/admin/coupons");
    return result;
  });
}

export async function deleteCouponAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction("coupon.delete", async (adminId) => {
    await deleteCoupon(parseOrThrow(z.object({ couponId: id }), input).couponId, adminId);
    revalidatePath("/admin/coupons");
    return null;
  });
}

export async function addAdminAction(input: unknown): Promise<ActionResult<{ name: string }>> {
  return adminAction("admin.add", async (adminId) => {
    const data = parseOrThrow(z.object({ email: z.string().trim().toLowerCase().email("Enter their email address.").max(254) }), input);
    const result = await addAdmin(data.email, adminId);
    revalidatePath("/admin/admins");
    return { name: result.name };
  });
}

export async function removeAdminAction(input: unknown): Promise<ActionResult<null>> {
  return adminAction("admin.remove", async (adminId) => {
    await removeAdmin(parseOrThrow(z.object({ userId: id }), input).userId, adminId);
    revalidatePath("/admin/admins");
    return null;
  });
}

/** Books the order with Delhivery, or (dry run, the default) shows the request without sending it. */
export async function createShipmentAction(input: unknown): Promise<ActionResult<ShipmentResult>> {
  return adminAction("shipment.create", async (adminId) => {
    const data = parseOrThrow(z.object({ orderId: id }), input);
    const result = await createShipmentForOrder(data.orderId, adminId);
    revalidatePath(`/admin/orders/${data.orderId}`);
    return result;
  });
}

/** Reads Delhivery's tracking for one order's parcels right now. */
export async function refreshTrackingAction(input: unknown): Promise<ActionResult<SyncResult>> {
  return adminAction("shipment.refresh", async () => {
    const data = parseOrThrow(z.object({ orderId: id }), input);
    const result = await syncOrderShipments(data.orderId);
    revalidatePath(`/admin/orders/${data.orderId}`);
    revalidatePath("/admin/shipments");
    return result;
  });
}

/** Reads Delhivery's tracking for every open parcel right now (the scheduled job does this every 15 minutes). */
export async function refreshAllTrackingAction(): Promise<ActionResult<SyncResult>> {
  return adminAction("shipment.refresh_all", async () => {
    const result = await syncOpenShipments({ minAgeMinutes: 0 });
    revalidatePath("/admin/shipments");
    revalidatePath("/admin/orders");
    return result;
  });
}

/** One pickup request for every booked parcel still waiting at the warehouse (dry run by default). */
export async function requestPickupAction(input: unknown): Promise<ActionResult<PickupResult>> {
  return adminAction("pickup.request", async (adminId) => {
    const data = parseOrThrow(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }), input);
    const result = await requestPickupForWaiting(adminId, data);
    revalidatePath("/admin/shipments");
    return result;
  });
}

export async function saveGiftOptionAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return adminAction("gift_option.save", async (adminId) => {
    const result = await saveGiftOption(parseOrThrow(giftOptionInputSchema, input), adminId);
    revalidatePath("/admin/gift-packs");
    return result;
  });
}
