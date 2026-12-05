"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-full bg-amber-50 px-4 py-2.5 font-body text-body-md text-light-on-surface shadow-sm outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary read-only:cursor-default read-only:text-light-on-surface-variant read-only:focus:ring-0";

const labelClass = "font-body text-label-sm text-light-on-surface-variant";

// Name is saved through Better Auth's own update-user endpoint, which checks the session.
// Email and phone are sign-in identifiers, so they're shown read-only here.
export function ProfileForm({
  name,
  email,
  phone,
  address,
}: {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const trimmed = value.trim();
  const dirty = trimmed !== name && trimmed.length > 0;

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (!dirty || trimmed.length > 80) return;
        setState("saving");
        const { error } = await authClient.updateUser({ name: trimmed });
        if (error) {
          setState("error");
          return;
        }
        setState("saved");
        router.refresh();
        setTimeout(() => setState("idle"), 1800);
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-light-outline-variant pb-5">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">My account</h2>
          <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
            Update your parent profile and see your saved delivery address.
          </p>
        </div>
        <button
          type="submit"
          disabled={!dirty || state === "saving"}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate,box-shadow,opacity] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-95 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none",
            state === "saved" ? "bg-emerald-600" : "bg-light-primary hover:bg-light-primary-container",
          )}
        >
          {state === "saved" ? <Check className="size-4 animate-pop-in" aria-hidden="true" /> : null}
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Save changes"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Full name</span>
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={80}
            autoComplete="name"
            required
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Email address</span>
          <input value={email ?? "Not added"} readOnly className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Phone number</span>
          <input value={phone ?? "Not added"} readOnly className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Default delivery address</span>
          <input value={address ?? "Added at checkout"} readOnly className={fieldClass} />
        </label>
      </div>

      {state === "error" ? (
        <p role="alert" className="font-body text-body-md text-light-secondary">
          Couldn&apos;t save your name. Please try again.
        </p>
      ) : null}
    </form>
  );
}
