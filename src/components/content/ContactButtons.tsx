"use client";

import { useStorePhones } from "@/components/easy/CallStore";
import { CONTACT_PHONE, SUPPORT_EMAIL } from "@/lib/data/help";

// The store's own number, from Admin › Store settings, or else the one in the policies.
export function ContactButtons() {
  const phone = useStorePhones().phone || CONTACT_PHONE;
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="rounded-xl bg-white px-4 py-2.5 font-bold text-kart-green-deep hover:bg-kart-mint">📞 {phone}</a>
      <a href={`mailto:${SUPPORT_EMAIL}`} className="rounded-xl border border-white/40 px-4 py-2.5 font-bold break-all hover:bg-white/10">✉️ {SUPPORT_EMAIL}</a>
    </div>
  );
}
