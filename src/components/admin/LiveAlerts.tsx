"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rupee } from "@/lib/format";
import { itemCount } from "@/lib/orders";
import { waitsForNeighbours } from "@/lib/together";
import { useAdminAuth } from "@/lib/store/admin-auth";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";
import { useOrderStatus } from "@/lib/store/order-status";
import { useOrders, type Order } from "@/lib/store/orders";
import { advanceOrder, playChime } from "./actions";

const SOUND_KEY = "kart-admin-sound";

// Keeps the admin live: picks up changes made in other tabs (the shop, the packer
// screen), chimes and shows a card for each new order, and puts the count of new
// orders in the browser tab title.
export function LiveAlerts({ newCount }: { newCount: number }) {
  const [toasts, setToasts] = useState<Order[]>([]);
  const [sound, setSound] = useState(() => typeof window === "undefined" || localStorage.getItem(SOUND_KEY) !== "off");
  const soundRef = useRef(sound);
  const staff = useAdminAuth((s) => s.name) ?? "Admin";

  useEffect(() => {
    soundRef.current = sound;
    localStorage.setItem(SOUND_KEY, sound ? "on" : "off");
  }, [sound]);

  // Changes saved by another tab arrive as storage events.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "kart-orders") void useOrders.persist.rehydrate();
      if (e.key === "kart-order-status") void useOrderStatus.persist.rehydrate();
      if (e.key === "kart-admin-catalog") void useCatalogAdmin.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Orders that appear after the admin opened count as new arrivals.
  useEffect(() => {
    const known = new Set(useOrders.getState().orders.map((o) => o.id));
    return useOrders.subscribe((s) => {
      // An order neighbours can still join rings when it can be packed, not before.
      const ready = s.orders.filter((o) => !waitsForNeighbours(o, Date.now()));
      const fresh = ready.filter((o) => !known.has(o.id) && !o.cancelledAt);
      ready.forEach((o) => known.add(o.id));
      if (!fresh.length) return;
      if (soundRef.current) playChime();
      setToasts((t) => [...fresh, ...t].slice(0, 3));
    });
  }, []);

  useEffect(() => {
    const base = "Store admin · Pakkinti Basket";
    document.title = newCount ? `(${newCount}) New orders · ${base}` : base;
  }, [newCount]);

  // The Orders page already lists them, and the cards would cover its buttons.
  const onOrders = usePathname() === "/admin/orders";
  const dismiss = (id: string) => setToasts((t) => t.filter((x) => x.id !== id));

  return (
    <>
      <button
        type="button"
        onClick={() => setSound((v) => !v)}
        aria-pressed={sound}
        title="Chime when a new order arrives"
        className="rounded-xl px-3 py-2 text-left text-sm font-semibold text-kart-muted hover:bg-kart-offwhite"
      >
        {sound ? "🔔 Order sound on" : "🔕 Order sound off"}
      </button>
      <div aria-live="assertive" className="fixed right-4 bottom-20 z-[95] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {!onOrders && toasts.map((o, i) => (
          <div key={o.id} className={`rounded-2xl border-2 border-kart-green bg-white p-4 shadow-kart-lg ${i ? "hidden md:block" : ""}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-kart-green-dark uppercase">New order</p>
                <p className="font-extrabold">
                  #{o.id} · {rupee(o.total)}
                </p>
                <p className="text-sm text-kart-muted">
                  {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"} · {o.payment}
                </p>
              </div>
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(o.id)} className="text-xl text-kart-muted hover:text-kart-ink">
                ×
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  advanceOrder(o.id, "accepted", staff);
                  dismiss(o.id);
                }}
                className="h-9 flex-1 rounded-lg bg-kart-green text-sm font-bold text-white hover:bg-kart-green-dark"
              >
                Accept
              </button>
              <Link
                href={`/admin/orders?open=${o.id}`}
                onClick={() => dismiss(o.id)}
                className="grid h-9 flex-1 place-items-center rounded-lg border border-kart-line text-sm font-bold hover:bg-kart-offwhite"
              >
                View
              </Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
