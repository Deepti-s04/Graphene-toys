import "server-only";

import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

// Who can use /admin. The role lives on the user (Better Auth admin plugin: "admin" or
// "customer"); nobody can be made an admin without a verified account of their own.

export async function listAdmins() {
  return prisma.user.findMany({
    where: { role: "admin" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, createdAt: true, banned: true },
  });
}

export async function addAdmin(email: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { email: { equals: email.trim(), mode: "insensitive" } },
      select: { id: true, name: true, email: true, role: true, emailVerified: true, banned: true },
    });
    if (!user) {
      throw new AppError("NOT_FOUND", "There's no account with that email. Ask them to sign up on the store first, then add them here.");
    }
    if (user.role === "admin") throw new AppError("CONFLICT", `${user.name} is already an admin.`);
    if (user.banned) throw new AppError("CONFLICT", "That account is banned, so it can't be made an admin.");
    if (!user.emailVerified) {
      throw new AppError("CONFLICT", "They haven't verified their email yet. Ask them to open the verification link first.");
    }
    await tx.user.update({ where: { id: user.id }, data: { role: "admin" } });
    await tx.auditLog.create({
      data: { actorId, action: "admin.add", targetType: "User", targetId: user.id, metadata: { email: user.email } },
    });
    return { id: user.id, name: user.name };
  });
}

export async function removeAdmin(userId: string, actorId: string) {
  if (userId === actorId) throw new AppError("CONFLICT", "You can't remove your own admin access. Ask another admin to do it.");
  return prisma.$transaction(async (tx) => {
    // Lock the admin rows so two removals at once can't leave the store with none.
    const admins = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "user" WHERE "role" = 'admin' FOR UPDATE`;
    const target = admins.find((a) => a.id === userId);
    if (!target) throw notFound("Admin");
    if (admins.length <= 1) throw new AppError("CONFLICT", "That's the only admin. Add another admin first.");
    const user = await tx.user.update({ where: { id: userId }, data: { role: "customer" }, select: { email: true } });
    await tx.auditLog.create({
      data: { actorId, action: "admin.remove", targetType: "User", targetId: userId, metadata: { email: user.email } },
    });
  });
}
