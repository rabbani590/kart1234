"use client";

import { parentsMessage, waLink } from "@/lib/store/for-parents";
import { useStorePhones } from "@/components/easy/CallStore";
import { useLang, useT } from "@/lib/i18n";

// After ordering for parents: tell them on WhatsApp, or call them, in one tap.
export function ShareWithParents({ name, phone, orderId, hidePrices }: { name: string; phone: string; orderId: string; hidePrices?: boolean }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { phone: storePhone } = useStorePhones();
  return (
    <div className="rounded-2xl bg-rose-50 p-3.5 text-sm">
      <b className="block text-base">👵 {t("Sending to {name}", { name })}</b>
      <p className="mt-1 text-kart-muted">
        {t("We'll call {phone} before reaching the house.", { phone: `+91 ${phone}` })}
        {hidePrices && ` ${t("No bill with prices goes in the bag.")}`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={waLink(phone, parentsMessage(name, orderId, storePhone, lang === "te"))}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 font-bold text-white hover:brightness-95"
        >
          💬 {t("Tell {name} on WhatsApp", { name })}
        </a>
        <a href={`tel:+91${phone}`} className="flex items-center justify-center gap-2 rounded-xl border-2 border-kart-green bg-white px-4 py-3 font-bold text-kart-green-dark">
          📞 {t("Call")}
        </a>
      </div>
    </div>
  );
}
