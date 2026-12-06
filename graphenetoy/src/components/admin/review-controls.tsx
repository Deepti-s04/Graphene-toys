"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { setReviewStatusAction } from "@/app/admin/actions";

import { buttonClass } from "./ui";

export function ReviewControls({ reviewId, hidden }: { reviewId: string; hidden: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await setReviewStatusAction({ reviewId, status: hidden ? "PUBLISHED" : "HIDDEN" });
            if (!res.ok) return setError(res.message);
            router.refresh();
          })
        }
        className={hidden ? buttonClass.secondary : buttonClass.danger}
      >
        {pending ? "Saving…" : hidden ? "Show again" : "Hide"}
      </button>
      {error && <span role="alert" className="type-label-sm text-rose-900">{error}</span>}
    </div>
  );
}
