"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { FileUp } from "lucide-react";

import { importProductsAction } from "@/app/admin/actions";
import type { ImportReport } from "@/modules/admin/bulk";

import { buttonClass } from "./ui";

/** Upload an edited product CSV: check it first (nothing saved), then apply it. */
export function ImportCsv() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function reset() {
    setText(null);
    setFileName("");
    setReport(null);
    setError(null);
    if (input.current) input.current.value = "";
  }

  function send(apply: boolean) {
    if (!text) return;
    setError(null);
    start(async () => {
      const res = await importProductsAction({ text, apply });
      if (!res.ok) return setError(res.message);
      setReport(res.data);
      if (apply) router.refresh();
    });
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className={buttonClass.secondary} aria-expanded={open}>
        <FileUp className="size-4" aria-hidden="true" /> Import CSV
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 flex w-[min(92vw,28rem)] flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-lg">
          <p className="type-body-md text-on-surface-variant">
            Export the products, fill in prices, categories and descriptions in Excel, then upload the file here. Rows are matched by <strong>sku</strong>. Empty cells are left as they are.
          </p>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              reset();
              if (!file) return;
              setFileName(file.name);
              setText(await file.text());
            }}
            className="type-label-sm"
          />
          {text && !report && (
            <button type="button" disabled={pending} onClick={() => send(false)} className={buttonClass.primary}>
              {pending ? "Checking…" : `Check ${fileName}`}
            </button>
          )}
          {error && (
            <p role="alert" className="type-label-lg text-rose-900">
              {error}
            </p>
          )}
          {report && (
            <div className="flex flex-col gap-2 rounded-lg bg-surface-container-low p-3 type-body-md">
              <p className="type-label-lg">
                {report.applied ? "Saved. " : "Nothing saved yet. "}
                {report.rows} row{report.rows === 1 ? "" : "s"}: {report.changed} updated, {report.errors.length} with problems
                {report.notPublished.length ? `, ${report.notPublished.length} not published` : ""}.
              </p>
              {report.errors.length > 0 && (
                <ul className="max-h-40 list-disc overflow-auto pl-5 type-label-sm text-rose-900">
                  {report.errors.slice(0, 30).map((e) => (
                    <li key={`${e.row}-${e.message}`}>
                      Row {e.row} ({e.sku || "no sku"}): {e.message}
                    </li>
                  ))}
                  {report.errors.length > 30 && <li>…and {report.errors.length - 30} more.</li>}
                </ul>
              )}
              {report.notPublished.length > 0 && (
                <ul className="max-h-32 list-disc overflow-auto pl-5 type-label-sm text-amber-950">
                  {report.notPublished.slice(0, 20).map((n) => (
                    <li key={n.name}>
                      {n.name}: {n.reason}
                    </li>
                  ))}
                </ul>
              )}
              {!report.applied && report.changed > 0 && (
                <div className="flex gap-2">
                  <button type="button" disabled={pending} onClick={() => send(true)} className={buttonClass.primary}>
                    {pending ? "Saving…" : `Apply ${report.changed} change${report.changed === 1 ? "" : "s"}`}
                  </button>
                  <button type="button" onClick={reset} className={buttonClass.secondary}>
                    Choose another file
                  </button>
                </div>
              )}
              {report.applied && (
                <button type="button" onClick={() => { reset(); setOpen(false); }} className={buttonClass.secondary}>
                  Done
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
