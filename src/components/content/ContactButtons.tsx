"use client";

import { useStorePhones } from "@/components/easy/CallStore";
import { SUPPORT_EMAIL } from "@/lib/data/help";

// The store's own number, from Admin › Store settings. Nothing shows until there is one.
export function ContactButtons() {
  const { phone, tel } = useStorePhones();
  if (!phone && !SUPPORT_EMAIL) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      {phone && <a href={tel} className="rounded-xl bg-white px-4 py-2.5 font-bold text-kart-green-deep hover:bg-kart-mint">📞 {phone}</a>}
      {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}`} className="rounded-xl border border-white/40 px-4 py-2.5 font-bold hover:bg-white/10">✉️ {SUPPORT_EMAIL}</a>}
    </div>
  );
}
