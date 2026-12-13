"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copies an offer code so it can be pasted at checkout. */
export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(code).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-light-primary px-4 py-2 font-body text-label-lg text-light-on-primary"
    >
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
