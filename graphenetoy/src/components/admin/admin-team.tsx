"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { addAdminAction, removeAdminAction } from "@/app/admin/actions";

import { buttonClass, fieldClass } from "./ui";

/** Add an admin by the email of an existing, verified account. */
export function AddAdminForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        start(async () => {
          const res = await addAdminAction({ email });
          if (!res.ok) return setMessage({ ok: false, text: res.fields?.email?.[0] ?? res.message });
          setMessage({ ok: true, text: `${res.data.name} is now an admin.` });
          setEmail("");
          router.refresh();
        });
      }}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="type-label-lg text-on-surface">Email of their account</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            autoComplete="off"
            className={fieldClass}
          />
        </label>
        <button type="submit" disabled={pending || !email.trim()} className={buttonClass.primary}>
          {pending ? "Adding…" : "Make admin"}
        </button>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`type-label-lg ${message.ok ? "text-emerald-800" : "text-rose-900"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}

export function RemoveAdminButton({ userId, name, disabled }: { userId: string; name: string; disabled?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending || disabled}
        onClick={() => {
          if (!window.confirm(`Remove admin access for ${name}? They keep their shopper account.`)) return;
          setError(null);
          start(async () => {
            const res = await removeAdminAction({ userId });
            if (!res.ok) return setError(res.message);
            router.refresh();
          });
        }}
        className={buttonClass.danger}
      >
        {pending ? "Removing…" : "Remove access"}
      </button>
      {error && (
        <span role="alert" className="max-w-xs text-right type-label-sm text-rose-900">
          {error}
        </span>
      )}
    </span>
  );
}
