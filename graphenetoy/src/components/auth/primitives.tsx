"use client";

import { useId, useState } from "react";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

/** 48px inputs to line up with the `xl` buttons; 16px text so iOS never zooms on focus. */
export const authInputClass =
  "h-12 rounded-md bg-surface-container-lowest px-4 text-base placeholder:text-outline md:text-base";

export function AuthHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-gutter-lg flex flex-col gap-gutter-xs">
      <h1 className="type-headline-md text-on-surface">{title}</h1>
      <p className="type-body-lg text-on-surface-variant">{description}</p>
    </div>
  );
}

type TextFieldProps = Omit<React.ComponentProps<"input">, "id"> & {
  label: string;
  error?: string;
  /** Right-aligned on the label row, e.g. "Forgot password?". */
  aside?: React.ReactNode;
};

export function TextField({
  label,
  error,
  aside,
  className,
  type,
  "aria-describedby": hintId,
  ...input
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hintId].filter(Boolean).join(" ") || undefined;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={cn("flex flex-col gap-gutter-sm", className)}>
      <div className="flex items-baseline justify-between gap-gutter-md">
        <Label htmlFor={id} className="type-label-lg text-on-surface">
          {label}
        </Label>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={isPassword && revealed ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(authInputClass, isPassword && "pr-12")}
          {...input}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
            className="absolute top-1/2 right-2 size-9 -translate-y-1/2 rounded-sm text-on-surface-variant"
          >
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
      {error && (
        <p id={errorId} className="flex items-center gap-gutter-xs type-label-sm text-error">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

/** Form-level message. Errors interrupt (role=alert); confirmations are polite. */
export function FormAlert({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md px-gutter-md py-3 type-body-md",
        tone === "error"
          ? "bg-error-container text-on-error-container"
          : "bg-surface-container-low text-on-surface",
      )}
    >
      {children}
    </p>
  );
}

export function OrDivider() {
  return (
    <div className="my-gutter-lg flex items-center gap-gutter-md" role="presentation">
      <Separator className="flex-1" />
      <span className="type-body-md text-on-surface-variant">or</span>
      <Separator className="flex-1" />
    </div>
  );
}

/** Google's multicolour "G", as Google's sign-in branding guidelines require. */
export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
