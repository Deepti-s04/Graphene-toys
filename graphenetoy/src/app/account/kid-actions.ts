"use server";

import { z } from "zod";

import { kidInputSchema } from "@/modules/kids/schemas";
import { createKid, deleteKid, updateKid } from "@/modules/kids/service";
import type { KidDto } from "@/modules/kids/types";
import { runAction, type ActionResult } from "@/server/api/action";
import { requireApiUser } from "@/server/api/session";
import { parseOrThrow } from "@/server/api/validate";
import { enforceRateLimit } from "@/server/rate-limit";

// Kids' play profiles on /account (ADR-028). Public endpoints: sign-in, rate limit, Zod,
// and the service only touches the signed-in user's rows.

const idSchema = z.string().min(1).max(64);

export async function saveKidAction(kidId: string | null, input: unknown): Promise<ActionResult<KidDto>> {
  return runAction("saveKid", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("account.kids", session.user.id);
    const data = parseOrThrow(kidInputSchema, input);
    return kidId
      ? updateKid(session.user.id, parseOrThrow(idSchema, kidId), data)
      : createKid(session.user.id, data);
  });
}

export async function deleteKidAction(kidId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteKid", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("account.kids", session.user.id);
    await deleteKid(session.user.id, parseOrThrow(idSchema, kidId));
    return null;
  });
}
