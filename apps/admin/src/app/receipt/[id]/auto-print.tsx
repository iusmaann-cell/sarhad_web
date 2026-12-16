"use client";

import { Printer, X } from "lucide-react";
import { useEffect } from "react";

/** Opens the print dialog once the receipt (and its logo) has loaded. */
export function AutoPrint({ printLabel, closeLabel }: { printLabel: string; closeLabel: string }) {
  useEffect(() => {
    const go = () => window.setTimeout(() => window.print(), 300);
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  }, []);
  return (
    <div className="mb-4 flex justify-center gap-2 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
      >
        <Printer className="size-4" aria-hidden /> {printLabel}
      </button>
      <button
        type="button"
        onClick={() => window.close()}
        className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold"
      >
        <X className="size-4" aria-hidden /> {closeLabel}
      </button>
    </div>
  );
}
