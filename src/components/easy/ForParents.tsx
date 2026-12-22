"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AddressForm } from "@/components/account/AddressForm";
import { formatAddress, hydrateAccount, useAccount } from "@/lib/store/account";
import { useCheckout } from "@/lib/store/checkout";
import { useT } from "@/lib/i18n";

const STEPS: [string, string][] = [
  ["🏠", "Save your parents' address once"],
  ["🛒", "Shop from anywhere: Hyderabad, Bangalore or abroad"],
  ["👵", "At checkout, pick Parents and pay online"],
  ["📞", "We call them before we arrive, and you tell them on WhatsApp"],
];

// /for-parents: order from another city and deliver to parents' house in Vuyyuru.
export function ForParents() {
  const t = useT();
  const hydrated = useAccount((s) => s.hydrated);
  const all = useAccount((s) => s.addresses);
  const addresses = all.filter((a) => a.label === "Parents");
  useEffect(hydrateAccount, []);
  const select = useCheckout((s) => s.selectAddress);
  const [adding, setAdding] = useState(false);

  return (
    <div className="mx-auto mt-5 mb-16 max-w-3xl">
      <div className="rounded-3xl bg-gradient-to-br from-rose-100 to-orange-50 p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">👵👴 {t("Order for your parents")}</h1>
        <p className="mt-1 text-[15px] text-kart-muted">
          {t("Living away from home? Send groceries to your parents in Vuyyuru, Katuru, Kankipadu, Pamarru or Pamidimukkala. You order and pay, they just open the door.")}
        </p>
      </div>

      <ol className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {STEPS.map(([icon, text], i) => (
          <li key={text} className="flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-rose-50 text-2xl" aria-hidden>{icon}</span>
            <span className="text-[15px] font-semibold">
              <span className="text-kart-muted">{i + 1}. </span>
              {t(text)}
            </span>
          </li>
        ))}
      </ol>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-bold">{t("Parents' address")}</h2>
        {!hydrated ? (
          <div className="h-32 rounded-2xl bg-kart-offwhite" />
        ) : adding || !addresses.length ? (
          <AddressForm forParents onDone={() => setAdding(false)} onSaved={(id) => select(id)} />
        ) : (
          <div className="grid gap-2.5">
            {addresses.map((a) => (
              <div key={a.id} className="rounded-2xl border-2 border-rose-200 bg-white p-4">
                <b className="block text-base">👵 {a.name} · +91 {a.phone}</b>
                <p className="mt-0.5 text-sm text-kart-muted">{formatAddress(a)}</p>
              </div>
            ))}
            <button type="button" onClick={() => setAdding(true)} className="justify-self-start text-sm font-bold text-kart-green">
              + {t("Add another family address")}
            </button>
            <Link
              href="/"
              onClick={() => select(addresses[0].id)}
              className="mt-2 rounded-xl bg-kart-green px-5 py-4 text-center text-lg font-extrabold text-white hover:bg-kart-green-dark"
            >
              {t("Start shopping for them")} ›
            </Link>
            <p className="text-sm text-kart-muted">{t("At checkout, their address is already picked. You can change it there.")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
