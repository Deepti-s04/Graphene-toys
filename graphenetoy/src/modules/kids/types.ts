/** Shown as Female / Male / Prefer not to say (ADR-029). */
export const KID_GENDERS = ["GIRL", "BOY", "UNSPECIFIED"] as const;
export type KidGender = (typeof KID_GENDERS)[number];

export const KID_GENDER_LABELS: Record<KidGender, string> = {
  GIRL: "Female",
  BOY: "Male",
  UNSPECIFIED: "Prefer not to say",
};

/** A kid profile as the account page sees it. `birthDate` is `YYYY-MM-DD`. */
export type KidDto = { id: string; name: string; birthDate: string; gender: KidGender };
