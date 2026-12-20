"use client";

import { useLocation } from "@/lib/store/location";

export function LocationButton() {
  const area = useLocation((s) => s.area);
  const setOpen = useLocation((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className="min-w-0 flex-1 text-left md:w-52 md:flex-none md:border-l md:border-kart-line md:pl-5"
    >
      <strong className="block text-base">Delivery in {area.etaMinutes} minutes</strong>
      <span className="block truncate text-[13px] text-kart-muted">
        {area.name === area.city ? area.name : `${area.name}, ${area.city}`} {area.pincode} <span className="text-kart-green">▾</span>
      </span>
    </button>
  );
}
