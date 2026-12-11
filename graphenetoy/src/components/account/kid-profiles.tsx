"use client";

import { ArrowRight, Baby, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteKidAction, saveKidAction } from "@/app/account/kid-actions";
import { cn } from "@/lib/utils";
import { ageGroupFor, ageOn, formatAge, isRealDate, MAX_KID_AGE, MAX_KIDS_PER_USER, yearsBefore } from "@/modules/kids/age";
import { KID_GENDER_LABELS, KID_GENDERS, type KidDto, type KidGender } from "@/modules/kids/types";

// Kids' play profiles (ADR-028): name, date of birth and age, two per row. The age is worked
// out from the birth date, so it goes up by itself every birthday.

const fieldClass =
  "w-full rounded-full bg-amber-50 px-4 py-2.5 font-body text-body-md text-light-on-surface shadow-sm outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary";
const labelClass = "font-body text-label-sm text-light-on-surface-variant";

const AVATAR_TINTS = [
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
  "bg-amber-100 text-amber-800",
  "bg-emerald-100 text-emerald-800",
  "bg-violet-100 text-violet-800",
];

const dobFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function KidProfiles({
  kids,
  today,
}: {
  kids: KidDto[];
  /** Today in the store's time zone (from the server). */
  today: string;
}) {
  // null = closed, "new" = adding, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(kids.length === 0 ? "new" : null);
  const canAdd = kids.length < MAX_KIDS_PER_USER && editing !== "new";

  return (
    <div className="mt-8">
      <div className="flex items-end justify-between gap-3">
        <h3 className="font-headline text-title-lg text-light-on-surface">Kids&apos; play profiles</h3>
        {canAdd && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-body text-label-sm text-light-on-surface-variant transition-colors duration-[120ms] hover:bg-light-surface-container hover:text-light-primary"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add kid profile
          </button>
        )}
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
        {kids.map((kid, index) => (
          <li key={kid.id} className="flex flex-col">
            {editing === kid.id ? (
              <KidForm kid={kid} today={today} onDone={() => setEditing(null)} canCancel />
            ) : (
              <>
                <KidCard
                  kid={kid}
                  today={today}
                  tint={AVATAR_TINTS[index % AVATAR_TINTS.length]}
                  onEdit={() => setEditing(kid.id)}
                />
                {/* Outside the card, bottom right: toys in this kid's age band. */}
                <div className="mt-1.5 flex justify-end">
                  <Link
                    href={`/shop?age=${encodeURIComponent(ageGroupFor(ageOn(kid.birthDate, today).years))}`}
                    className="group/browse inline-flex items-center gap-1 rounded-full px-2 py-1 font-body text-label-sm text-light-primary transition-colors duration-[120ms] hover:bg-light-surface-container"
                  >
                    Browse for {kid.name}
                    <ArrowRight
                      className="size-3.5 transition-transform duration-200 group-hover/browse:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </>
            )}
          </li>
        ))}
        {editing === "new" && (
          <li>
            <KidForm today={today} onDone={() => setEditing(null)} canCancel={kids.length > 0} />
          </li>
        )}
      </ul>
    </div>
  );
}

function KidCard({ kid, today, tint, onEdit }: { kid: KidDto; today: string; tint: string; onEdit: () => void }) {
  const router = useRouter();
  const [deleting, startDelete] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-1 flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50/60 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full font-headline text-title-lg shadow-sm", tint)}>
            {kid.name.trim()[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-headline text-title-lg text-light-on-surface">{kid.name}</p>
            {kid.gender !== "UNSPECIFIED" && <p className={labelClass}>{KID_GENDER_LABELS[kid.gender]}</p>}
          </div>
        </div>
        {!confirming && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${kid.name}'s profile`}
              className="flex size-8 items-center justify-center rounded-full text-light-on-surface-variant transition-colors hover:bg-white hover:text-light-primary"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Remove ${kid.name}'s profile`}
              className="flex size-8 items-center justify-center rounded-full text-light-on-surface-variant transition-colors hover:bg-white hover:text-light-secondary"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-md bg-white px-3 py-2 shadow-sm">
          <dt className={labelClass}>Date of birth</dt>
          <dd className="font-body text-body-md text-light-on-surface">{dobFormat.format(new Date(kid.birthDate))}</dd>
        </div>
        <div className="rounded-md bg-white px-3 py-2 shadow-sm">
          <dt className={labelClass}>Age</dt>
          <dd className="font-body text-body-md text-light-on-surface">{formatAge(ageOn(kid.birthDate, today))}</dd>
        </div>
      </dl>

      {confirming && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="font-body text-label-sm text-light-on-surface-variant">Remove {kid.name}?</span>
          <button
            type="button"
            disabled={deleting}
            onClick={() =>
              startDelete(async () => {
                const result = await deleteKidAction(kid.id);
                if (!result.ok) {
                  setError(result.message);
                  setConfirming(false);
                  return;
                }
                router.refresh();
              })
            }
            className="rounded-full bg-light-secondary px-3.5 py-1.5 font-body text-label-lg text-light-on-secondary disabled:opacity-60"
          >
            {deleting ? "Removing…" : "Remove"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="rounded-full px-3 py-1.5 font-body text-label-lg text-light-on-surface-variant hover:bg-white"
          >
            Keep
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="font-body text-label-sm text-light-secondary">
          {error}
        </p>
      )}
    </div>
  );
}

function KidForm({
  kid,
  today,
  canCancel,
  onDone,
}: {
  kid?: KidDto;
  today: string;
  canCancel: boolean;
  onDone: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(kid?.name ?? "");
  const [birthDate, setBirthDate] = useState(kid?.birthDate ?? "");
  const [gender, setGender] = useState<KidGender | null>(kid?.gender ?? null);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const earliest = yearsBefore(today, MAX_KID_AGE + 1);
  const validDate = isRealDate(birthDate) && birthDate <= today && birthDate > earliest;
  const age = validDate ? ageOn(birthDate, today) : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        startSaving(async () => {
          const result = await saveKidAction(kid?.id ?? null, { name, birthDate, gender });
          if (!result.ok) {
            setErrors(result.fields ?? {});
            setMessage(result.fields ? null : result.message);
            return;
          }
          setErrors({});
          onDone();
          router.refresh();
        });
      }}
      className="flex flex-1 flex-col gap-3 rounded-lg border border-dashed border-sky-300 bg-sky-50 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 font-headline text-title-md text-light-on-surface">
          <Baby className="size-5 text-light-primary" aria-hidden="true" />
          {kid ? `Edit ${kid.name}` : "New kid profile"}
        </p>
        {canCancel && (
          <button
            type="button"
            onClick={onDone}
            aria-label="Cancel"
            className="flex size-8 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={labelClass}>Name</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          required
          autoComplete="off"
          placeholder="e.g. Aarav"
          aria-invalid={errors.name ? true : undefined}
          className={fieldClass}
        />
        {errors.name && <span className="font-body text-label-sm text-light-secondary">{errors.name[0]}</span>}
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Date of birth</span>
          <input
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            min={yearsBefore(today, MAX_KID_AGE)}
            max={today}
            required
            aria-invalid={errors.birthDate ? true : undefined}
            className={fieldClass}
          />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Age</span>
          <p aria-live="polite" className="rounded-full bg-white px-4 py-2.5 font-body text-body-md text-light-on-surface shadow-sm">
            {age ? formatAge(age) : <span className="text-light-outline">Auto</span>}
          </p>
        </div>
      </div>
      {errors.birthDate && <span className="font-body text-label-sm text-light-secondary">{errors.birthDate[0]}</span>}
      <fieldset className="flex flex-col gap-1.5">
        <legend className={cn(labelClass, "mb-1.5")}>Gender</legend>
        <div className="flex flex-wrap gap-2">
          {KID_GENDERS.map((value) => (
            <label
              key={value}
              className={cn(
                "cursor-pointer rounded-full px-3.5 py-1.5 font-body text-label-lg shadow-sm transition-colors duration-[120ms] has-focus-visible:ring-2 has-focus-visible:ring-light-primary",
                gender === value
                  ? "bg-light-primary text-light-on-primary"
                  : "bg-white text-light-on-surface-variant hover:text-light-on-surface",
              )}
            >
              <input
                type="radio"
                name={`gender-${kid?.id ?? "new"}`}
                value={value}
                checked={gender === value}
                onChange={() => setGender(value)}
                required
                className="sr-only"
              />
              {KID_GENDER_LABELS[value]}
            </label>
          ))}
        </div>
        {errors.gender && <span className="font-body text-label-sm text-light-secondary">{errors.gender[0]}</span>}
      </fieldset>
      {message && (
        <p role="alert" className="font-body text-label-sm text-light-secondary">
          {message}
        </p>
      )}

      <div className="mt-auto flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-light-primary px-5 py-2 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container active:scale-95 disabled:translate-y-0 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
