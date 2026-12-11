import "server-only";

import type { KidProfile } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { MAX_KIDS_PER_USER } from "./age";
import type { KidInput } from "./schemas";
import type { KidDto } from "./types";

// Kids' play profiles (ADR-028). Every function takes the signed-in user's id and only
// touches that user's rows (rule 7). Private data: never cached (RFC §11.1).

export type { KidDto };

function toDto(row: KidProfile): KidDto {
  return { id: row.id, name: row.name, birthDate: row.birthDate.toISOString().slice(0, 10), gender: row.gender };
}

// A DATE column: midnight UTC of that calendar day.
const toDbDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Oldest-added first, so siblings keep their order. */
export async function listKids(userId: string): Promise<KidDto[]> {
  const rows = await prisma.kidProfile.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
  return rows.map(toDto);
}

export async function createKid(userId: string, data: KidInput): Promise<KidDto> {
  return prisma.$transaction(async (tx) => {
    const count = await tx.kidProfile.count({ where: { userId } });
    if (count >= MAX_KIDS_PER_USER) {
      throw new AppError("CONFLICT", `You can add up to ${MAX_KIDS_PER_USER} kids. Remove one first.`);
    }
    const row = await tx.kidProfile.create({ data: { userId, name: data.name, birthDate: toDbDate(data.birthDate), gender: data.gender } });
    return toDto(row);
  });
}

export async function updateKid(userId: string, kidId: string, data: KidInput): Promise<KidDto> {
  const { count } = await prisma.kidProfile.updateMany({
    where: { id: kidId, userId },
    data: { name: data.name, birthDate: toDbDate(data.birthDate), gender: data.gender },
  });
  if (count === 0) throw notFound("Kid profile");
  return { id: kidId, name: data.name, birthDate: data.birthDate, gender: data.gender };
}

export async function deleteKid(userId: string, kidId: string): Promise<void> {
  const { count } = await prisma.kidProfile.deleteMany({ where: { id: kidId, userId } });
  if (count === 0) throw notFound("Kid profile");
}
