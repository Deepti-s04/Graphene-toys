"use client";

import { ChevronDown, Send } from "lucide-react";
import { useState } from "react";

import { SUPPORT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";

// FAQ answers avoid return/refund/cancellation promises: those policies are still an
// open decision (RFC §17.1 item 5). Add them once the owner confirms the policy.
const FAQS = [
  {
    q: "When will my order arrive?",
    a: "Orders over ₹999 ship free in a gift-ready box. You'll see the live status under Manage orders once your parcel is on its way.",
  },
  {
    q: "What if a piece goes missing?",
    a: "Send us your order number through the form below and tell us which part is missing. We'll help you sort it out.",
  },
  {
    q: "How do I pick the right toy for my child's age?",
    a: "Every toy shows an age pill, and its Safety & Specs tab lists materials and age guidance. Shop by age on the home page to browse by stage.",
  },
  {
    q: "Can I change my email or phone number?",
    a: "They're your sign-in details, so they can't be edited here yet. Contact us and we'll help you update them safely.",
  },
] as const;

export function FaqList() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {FAQS.map((faq, i) => {
        const isOpen = open === i;
        return (
          <li key={faq.q}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : i)}
              className="group w-full rounded-lg bg-amber-50 p-4 text-left shadow-sm transition-[translate,box-shadow,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:bg-amber-100/70 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="font-body text-title-md text-light-on-surface">{faq.q}</span>
                <ChevronDown
                  className={cn(
                    "mt-0.5 size-5 shrink-0 text-light-on-surface-variant transition-transform duration-200",
                    isOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </span>
              <span
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                )}
              >
                <span className="overflow-hidden">
                  <span className="block pt-2 font-body text-body-md text-light-on-surface-variant">{faq.a}</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const TOPICS = ["Order status & delivery", "Missing or damaged part", "Account help", "Something else"] as const;

const fieldClass =
  "w-full rounded-full bg-amber-50 px-4 py-2.5 font-body text-body-md text-light-on-surface shadow-sm outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary";

// Opens the parent's own email app with the message filled in, so nothing is sent from
// the server until a support inbox and email provider (Resend) are wired up.
export function ContactForm({ orderNumbers }: { orderNumbers: string[] }) {
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [order, setOrder] = useState("");
  const [message, setMessage] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const subject = `${topic}${order ? ` · ${order}` : ""}`;
        window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant">Topic</span>
          <select value={topic} onChange={(event) => setTopic(event.target.value)} className={cn(fieldClass, "appearance-none")}>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant">Order number (optional)</span>
          <input
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            list="account-order-numbers"
            maxLength={40}
            placeholder={orderNumbers[0] ? `e.g. ${orderNumbers[0]}` : "e.g. GT-1001"}
            className={fieldClass}
          />
          <datalist id="account-order-numbers">
            {orderNumbers.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="font-body text-label-sm text-light-on-surface-variant">How can we help?</span>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
          rows={4}
          maxLength={2000}
          placeholder="Tell us about your order or toy question…"
          className={cn(fieldClass, "resize-y rounded-lg")}
        />
      </label>
      <div className="flex items-center justify-end">
        <button
          type="submit"
          className="group inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-light-primary-container hover:shadow-md active:translate-y-0 active:scale-95"
        >
          <Send className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          Send message
        </button>
      </div>
    </form>
  );
}
