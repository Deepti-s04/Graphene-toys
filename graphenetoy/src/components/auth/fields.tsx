"use client";

import { useId, useState } from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-[46px] w-full rounded-2xl border border-input bg-cream px-4 text-base text-foreground sm:text-[14px] placeholder:text-muted-foreground transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:opacity-60";

type FieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  error?: string;
  /** Rendered on the label row, right-aligned (e.g. "Forgot password?"). */
  aside?: React.ReactNode;
};

export function Field({ label, error, aside, className, type, ...input }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[14px] font-semibold">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(inputClass, isPassword && "pr-12")}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
            className="absolute inset-y-0 right-1 my-auto flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {revealed ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-[13px] text-destructive">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

type CtaProps = React.ComponentProps<"button"> & {
  tone: "blue" | "red";
  icon: React.ReactNode;
  pending?: boolean;
  pendingLabel: string;
};

/** Full-width pill CTA in the display face. Blue = return visit, red = new account. */
export function PrimaryCta({ tone, icon, pending, pendingLabel, children, ...button }: CtaProps) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending || undefined}
      className={cn(
        "flex h-[50px] w-full items-center justify-center gap-2.5 rounded-full font-heading text-[16px] text-white transition-[background-color,transform] duration-150 ease-out outline-none focus-visible:ring-4 active:scale-[0.98] disabled:cursor-progress disabled:opacity-80",
        tone === "blue"
          ? "bg-brand-blue hover:bg-[#004f8f] focus-visible:ring-brand-blue/35"
          : "bg-brand-red hover:bg-[#c01e17] focus-visible:ring-brand-red/35",
      )}
      {...button}
    >
      {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : icon}
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Inline form-level status. Errors use role="alert"; successes are polite. */
export function FormStatus({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  const Icon = kind === "error" ? CircleAlert : CircleCheck;
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-2xl border px-4 py-3 text-[13.5px] leading-5",
        kind === "error"
          ? "border-destructive/25 bg-blush text-destructive"
          : "border-brand-green/30 bg-[#eaf6ec] text-[#1e6b34]",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
