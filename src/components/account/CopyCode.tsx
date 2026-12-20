"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";

export function CopyCode({ code }: { code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const t = useT();
  return (
    <button
      type="button"
      onClick={async () => {
        let ok = true;
        try {
          await navigator.clipboard.writeText(code);
        } catch {
          ok = false; // clipboard blocked; the code is still visible to copy by hand
        }
        setStatus(ok ? "copied" : "failed");
        setTimeout(() => setStatus("idle"), 1800);
      }}
      className="flex items-center gap-2 rounded-lg border-[1.5px] border-dashed border-kart-green bg-kart-mint px-3 py-1.5 font-mono text-sm font-bold text-kart-green-dark hover:bg-kart-mint-2"
      aria-label={t("Copy coupon code {code}", { code })}
    >
      {code}
      <span className="font-sans text-xs font-semibold text-kart-green">{t(status === "copied" ? "Copied ✓" : status === "failed" ? "Copy it by hand" : "Copy")}</span>
    </button>
  );
}
