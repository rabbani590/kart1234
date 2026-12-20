"use client";

import { useState } from "react";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
        } catch {
          /* clipboard blocked; the code is still visible */
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="flex items-center gap-2 rounded-lg border-[1.5px] border-dashed border-kart-green bg-kart-mint px-3 py-1.5 font-mono text-sm font-bold text-kart-green-dark hover:bg-kart-mint-2"
      aria-label={`Copy coupon code ${code}`}
    >
      {code}
      <span className="font-sans text-xs font-semibold text-kart-green">{copied ? "Copied ✓" : "Copy"}</span>
    </button>
  );
}
