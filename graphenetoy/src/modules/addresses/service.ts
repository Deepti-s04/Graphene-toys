import "server-only";

import type { Address } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { MAX_ADDRESSES_PER_USER, type AddressData } from "./schemas";
import type { AddressDto } from "./types";

// Saved delivery addresses (the customer's profile, RFC §6.1). Every function takes the
// signed-in user's id and only ever touches that user's rows (rule 7). Never cached (§11.1).

export function toAddressDto(row: Address): AddressDto {
  return {
    id: row.id,
    fullName: row.recipientName,
    phone: row.phone,
    pincode: row.pincode,
    line1: row.addressLine1,
    line2: row.addressLine2 ?? "",
    landmark: row.landmark,
    city: row.city,
    state: row.state,
    label: row.label ?? "Home",
    isDefault: row.isDefault,
    deliveryInstructions: row.deliveryInstructions,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

function toColumns(data: AddressData) {
  return {
    recipientName: data.fullName,
    phone: data.phone,
    pincode: data.pincode,
    addressLine1: data.line1,
    addressLine2: data.line2,
    landmark: data.landmark ?? null,
    city: data.city,
    state: data.state,
    countryCode: "IN",
    label: data.label,
    deliveryInstructions: data.deliveryInstructions ?? null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
  };
}

/** Default first, then most recently added. */
export async function listAddresses(userId: string): Promise<AddressDto[]> {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(toAddressDto);
}

export async function getOwnedAddress(userId: string, addressId: string): Promise<Address> {
  const row = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!row) throw notFound("Address");
  return row;
}

/** Saves a new address. The first one, or one marked default, becomes the default. */
export async function createAddress(userId: string, data: AddressData): Promise<AddressDto> {
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= MAX_ADDRESSES_PER_USER) {
      throw new AppError("CONFLICT", `You can save up to ${MAX_ADDRESSES_PER_USER} addresses. Remove one first.`);
    }
    const isDefault = data.isDefault || count === 0;
    if (isDefault) await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    const row = await tx.address.create({ data: { ...toColumns(data), userId, isDefault } });
    return toAddressDto(row);
  });
}

export async function updateAddress(userId: string, addressId: string, data: AddressData): Promise<AddressDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.address.findFirst({ where: { id: addressId, userId }, select: { isDefault: true } });
    if (!existing) throw notFound("Address");
    // Unticking "default" on the default address keeps it default: there must be one.
    const isDefault = data.isDefault || existing.isDefault;
    if (isDefault && !existing.isDefault) {
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }
    const row = await tx.address.update({ where: { id: addressId }, data: { ...toColumns(data), isDefault } });
    return toAddressDto(row);
  });
}
