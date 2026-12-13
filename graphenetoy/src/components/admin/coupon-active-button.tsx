"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { setCouponActiveAction } from "@/app/admin/actions";

import { buttonClass } from "./ui";

export function CouponActiveButton({ couponId, isActive }: { couponId: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await setCouponActiveAction({ couponId, isActive: !isActive });
            if (!res.ok) return setError(res.message);
            router.refresh();
          })
        }
        className={isActive ? buttonClass.danger : buttonClass.secondary}
      >
        {pending ? "Saving…" : isActive ? "Pause" : "Resume"}
      </button>
      {error && <span role="alert" className="type-label-sm text-rose-900">{error}</span>}
    </span>
  );
}
