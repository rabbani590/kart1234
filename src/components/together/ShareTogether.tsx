"use client";

import { useState } from "react";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { clockIST, sharedDelivery, MAX_HOMES } from "@/lib/together";

/** Sends the link to neighbours, on WhatsApp or anywhere else. */
export function ShareTogether({ link, area, closesAt }: { link: string; area: string; closesAt: number }) {
  const t = useT();
  const [copied, setCopied] = useState<"" | "Copied ✓" | "Copy it by hand">("");
  const text = `${t("I am ordering from Pakkinti Basket for {area}. Add your items before {time} and we share the delivery charge: as low as {amount} each.", { area: t(area), time: clockIST(closesAt), amount: rupee(sharedDelivery(MAX_HOMES)) })} ${link}`;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener" className="flex-[2] basis-44 rounded-xl bg-kart-green px-4 py-3 text-center font-bold text-white hover:bg-kart-green-dark">
          {t("Share on WhatsApp")}
        </a>
        <button
          type="button"
          onClick={async () => {
            const ok = await navigator.clipboard.writeText(link).then(() => true, () => false);
            setCopied(ok ? "Copied ✓" : "Copy it by hand");
            setTimeout(() => setCopied(""), 2500);
          }}
          className="flex-1 basis-28 rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-3 font-bold whitespace-nowrap text-kart-green hover:bg-kart-mint"
        >
          {t(copied || "Copy link")}
        </button>
      </div>
      {copied === "Copy it by hand" && <p className="mt-2 text-sm break-all select-all">{link}</p>}
    </div>
  );
}
