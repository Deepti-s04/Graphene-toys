"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { setProductStatusAction } from "@/app/admin/actions";

import { buttonClass } from "./ui";

export function ProductStatusButton({ productId, status }: { productId: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const target = status === "PUBLISHED" ? "ARCHIVED" : "PUBLISHED";
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await setProductStatusAction({ productId, status: target });
            if (!res.ok) return setError(res.message);
            router.refresh();
          })
        }
        className={target === "PUBLISHED" ? buttonClass.secondary : buttonClass.danger}
      >
        {pending ? "Saving…" : target === "PUBLISHED" ? "Publish" : "Archive"}
      </button>
      {error && <span role="alert" className="type-label-sm text-rose-900">{error}</span>}
    </span>
  );
}
