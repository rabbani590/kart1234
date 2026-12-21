"use client";

import { useState } from "react";
import { AddressForm, labelIcon } from "@/components/account/AddressForm";
import { Choice, Section } from "@/components/checkout/Section";
import { defaultAddress, formatAddress, useAccount } from "@/lib/store/account";
import { useCheckout } from "@/lib/store/checkout";
import type { Address } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { isForParents, useForParents } from "@/lib/store/for-parents";

function ParentsOptions({ name, phone }: { name: string; phone: string }) {
  const t = useT();
  const hidePrices = useForParents((s) => s.hidePrices);
  const setHidePrices = useForParents((s) => s.setHidePrices);
  return (
    <div className="mt-3 rounded-2xl bg-rose-50 p-3.5 text-sm">
      <b className="block text-base">👵 {t("Sending to {name}", { name })}</b>
      <ul className="mt-1.5 grid gap-1">
        <li>📞 {t("Our delivery person calls {phone} before reaching the house.", { phone })}</li>
        <li>💬 {t("After you order, tell them on WhatsApp in one tap.")}</li>
        <li>💳 {t("Pay online so they don't have to pay at the door.")}</li>
      </ul>
      <label className="mt-2.5 flex items-center gap-2 font-semibold">
        <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} />
        {t("Don't put the bill in the bag (hide prices from them)")}
      </label>
    </div>
  );
}

// Uses the addresses saved in My Account, so a new one added here shows up there too.
export function AddressSection() {
  const addresses = useAccount((s) => s.addresses);
  const t = useT();
  const removeAddress = useAccount((s) => s.removeAddress);
  const pickedId = useCheckout((s) => s.selectedAddressId);
  const select = useCheckout((s) => s.selectAddress);
  const [editing, setEditing] = useState<Address | "new" | "parents" | null>(null);
  const selected = addresses.find((a) => a.id === pickedId) ?? defaultAddress({ addresses });
  const formOpen = editing !== null || addresses.length === 0;

  return (
    <Section
      step={1}
      title="Delivery address"
      done={!!selected && !formOpen}
      summary={selected && !formOpen ? `${t(selected.label)} · ${formatAddress(selected)}` : t("Where should we deliver?")}
    >
      {formOpen ? (
        <AddressForm
          forParents={editing === "parents"}
          address={editing && editing !== "new" && editing !== "parents" ? editing : undefined}
          onDone={() => setEditing(null)}
          onSaved={(id) => select(id)}
        />
      ) : (
        <div role="radiogroup" aria-label={t("Saved addresses")} className="grid gap-2.5 sm:grid-cols-2">
          {addresses.map((a) => (
            <div key={a.id} className="relative">
              <Choice selected={a.id === selected?.id} onSelect={() => select(a.id)} className="w-full pr-28">
                <b className="text-sm">
                  {labelIcon(a.label)} {t(a.label)}
                </b>
                <p className="mt-1 text-sm">
                  {a.name} · {a.phone}
                </p>
                <p className="mt-0.5 text-[13px] text-kart-muted">{formatAddress(a)}</p>
              </Choice>
              <div className="absolute top-3 right-3 flex gap-2 text-xs font-bold">
                <button type="button" onClick={() => setEditing(a)} className="text-kart-green hover:underline">
                  {t("Edit")}
                </button>
                <button type="button" onClick={() => removeAddress(a.id)} className="text-kart-muted hover:underline">
                  {t("Delete")}
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="grid min-h-24 place-items-center rounded-2xl border-[1.5px] border-dashed border-kart-green/60 p-3 text-sm font-bold text-kart-green hover:bg-kart-mint"
          >
            + {t("Add new address")}
          </button>
          {!addresses.some((a) => a.label === "Parents") && (
            <button
              type="button"
              onClick={() => setEditing("parents")}
              className="grid min-h-24 place-items-center rounded-2xl border-[1.5px] border-dashed border-rose-300 p-3 text-center text-sm font-bold text-rose-700 hover:bg-rose-50"
            >
              <span>
                👵 {t("Send to parents or family")}
                <span className="block text-xs font-semibold text-kart-muted">{t("You pay here, we deliver to their house")}</span>
              </span>
            </button>
          )}
        </div>
      )}
      {!formOpen && isForParents(selected) && selected && <ParentsOptions name={selected.name} phone={selected.phone} />}
    </Section>
  );
}
