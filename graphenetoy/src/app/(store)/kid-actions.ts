"use server";

import { ageGroupFor, ageOn, STORE_TIME_ZONE, todayIso } from "@/modules/kids/age";
import { listKids } from "@/modules/kids/service";
import type { AgeGroup } from "@/modules/catalog/constants";
import { getSession } from "@/server/authz";
import { enforceRateLimit } from "@/server/rate-limit";

// Landing page "Browse for <kid>" (ADR-030): the signed-in shopper's kids with the age band
// they're in today. Called from the browser so the landing page stays static. Private data,
// never cached; returns only first name and age band. Signed out (or any failure): none.

export type KidBrowseOption = { name: string; ageGroup: AgeGroup };

export async function myKidsForBrowsing(): Promise<KidBrowseOption[]> {
  try {
    const session = await getSession();
    if (!session) return [];
    await enforceRateLimit("account.kids.read", session.user.id);
    const today = todayIso(STORE_TIME_ZONE);
    return (await listKids(session.user.id)).map((kid) => ({
      name: kid.name,
      ageGroup: ageGroupFor(ageOn(kid.birthDate, today).years),
    }));
  } catch {
    return [];
  }
}
