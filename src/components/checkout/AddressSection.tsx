"use client";

import { useState } from "react";
import { AddressForm } from "@/components/account/AddressForm";
import { Choice, Section } from "@/components/checkout/Section";
import { defaultAddress, formatAddress, useAccount } from "@/lib/store/account";
import { useCheckout } from "@/lib/store/checkout";
import type { Address } from "@/lib/types";

// Uses the addresses saved in My Account, so a new one added here shows up there too.
export function AddressSection() {
  const addresses = useAccount((s) => s.addresses);
  const removeAddress = useAccount((s) => s.removeAddress);
  const pickedId = useCheckout((s) => s.selectedAddressId);
  const select = useCheckout((s) => s.selectAddress);
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const selected = addresses.find((a) => a.id === pickedId) ?? defaultAddress({ addresses });
  const formOpen = editing !== null || addresses.length === 0;

  return (
    <Section
      step={1}
      title="Delivery address"
      done={!!selected && !formOpen}
      summary={selected && !formOpen ? `${selected.label} · ${formatAddress(selected)}` : "Where should we deliver?"}
    >
      {formOpen ? (
        <AddressForm
          address={editing && editing !== "new" ? editing : undefined}
          onDone={() => setEditing(null)}
          onSaved={(id) => select(id)}
        />
      ) : (
        <div role="radiogroup" aria-label="Saved addresses" className="grid gap-2.5 sm:grid-cols-2">
          {addresses.map((a) => (
            <div key={a.id} className="relative">
              <Choice selected={a.id === selected?.id} onSelect={() => select(a.id)} className="w-full pr-28">
                <b className="text-sm">
                  {a.label === "Home" ? "🏠" : a.label === "Work" ? "🏢" : "📍"} {a.label}
                </b>
                <p className="mt-1 text-sm">
                  {a.name} · {a.phone}
                </p>
                <p className="mt-0.5 text-[13px] text-kart-muted">{formatAddress(a)}</p>
              </Choice>
              <div className="absolute top-3 right-3 flex gap-2 text-xs font-bold">
                <button type="button" onClick={() => setEditing(a)} className="text-kart-green hover:underline">
                  Edit
                </button>
                <button type="button" onClick={() => removeAddress(a.id)} className="text-kart-muted hover:underline">
                  Delete
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="grid min-h-24 place-items-center rounded-2xl border-[1.5px] border-dashed border-kart-green/60 p-3 text-sm font-bold text-kart-green hover:bg-kart-mint"
          >
            + Add new address
          </button>
        </div>
      )}
    </Section>
  );
}
