"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { adminAction } from "@/modules/admin/guard";
import { adjustStock } from "@/modules/admin/inventory";
import { changeOrderStatus } from "@/modules/admin/orders";
import { productInputSchema } from "@/modules/admin/product-schema";
import { saveProduct, setProductStatus } from "@/modules/admin/products";
import { setReviewStatus } from "@/modules/admin/reviews";
import { AppError } from "@/server/api/errors";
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
