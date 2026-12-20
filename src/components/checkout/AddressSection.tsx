"use client";

import { useState } from "react";
import { Choice, inputCls, Section } from "@/components/checkout/Section";
import { formatAddress, useCheckout, type DeliveryAddress } from "@/lib/store/checkout";

const EMPTY: Omit<DeliveryAddress, "id"> = {
  label: "Home",
  name: "",
  phone: "",
  line1: "",
  area: "",
  landmark: "",
  city: "Vuyyuru",
  state: "Andhra Pradesh",
  pincode: "521165",
};

// We only deliver around our dark stores. Vuyyuru first, nearby pincodes next.
const SERVICEABLE = ["521165", "521164", "521166", "521162", "521163"];

export function AddressSection() {
  const addresses = useCheckout((s) => s.addresses);
  const selectedId = useCheckout((s) => s.selectedAddressId);
  const select = useCheckout((s) => s.selectAddress);
  const remove = useCheckout((s) => s.removeAddress);
  const [editing, setEditing] = useState<DeliveryAddress | "new" | null>(addresses.length ? null : "new");
  const selected = addresses.find((a) => a.id === selectedId);

  return (
    <Section
      step={1}
      title="Delivery address"
      done={!!selected && !editing}
      summary={selected && !editing ? `${selected.label} · ${formatAddress(selected)}` : "Where should we deliver?"}
    >
      {editing ? (
        <AddressForm
          initial={editing === "new" ? null : editing}
          onDone={() => setEditing(null)}
          canCancel={addresses.length > 0}
        />
      ) : (
        <div role="radiogroup" aria-label="Saved addresses" className="grid gap-2.5 sm:grid-cols-2">
          {addresses.map((a) => (
            <div key={a.id} className="relative">
              <Choice selected={a.id === selectedId} onSelect={() => select(a.id)} className="w-full pr-28">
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
                <button type="button" onClick={() => remove(a.id)} className="text-kart-muted hover:underline">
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

function AddressForm({
  initial,
  onDone,
  canCancel,
}: {
  initial: DeliveryAddress | null;
  onDone: () => void;
  canCancel: boolean;
}) {
  const save = useCheckout((s) => s.saveAddress);
  const [f, setF] = useState<Omit<DeliveryAddress, "id">>(initial ?? EMPTY);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return setError("Enter the receiver's name");
    if (!/^[6-9]\d{9}$/.test(f.phone)) return setError("Enter a valid 10-digit mobile number");
    if (!f.line1.trim()) return setError("Enter house / flat number");
    if (!f.area.trim()) return setError("Enter street or area");
    if (!/^\d{6}$/.test(f.pincode)) return setError("Enter a valid 6-digit pincode");
    if (!SERVICEABLE.includes(f.pincode))
      return setError("Sorry, we don't deliver to this pincode yet. We're in Vuyyuru for now.");
    save({ ...f, id: initial?.id ?? `addr-${Date.now()}` });
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-2.5 sm:grid-cols-2">
      <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Save as">
        {(["Home", "Work", "Other"] as const).map((l) => (
          <Choice key={l} selected={f.label === l} onSelect={() => set("label", l)} className="px-4 py-2 text-sm font-bold">
            {l}
          </Choice>
        ))}
      </div>
      <Field label="Receiver's name">
        <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" />
      </Field>
      <Field label="Mobile number">
        <div className="flex">
          <span className="grid place-items-center rounded-l-xl border-[1.5px] border-r-0 border-kart-line bg-kart-offwhite px-3 text-sm text-kart-muted">
            +91
          </span>
          <input
            className={`${inputCls} rounded-l-none`}
            inputMode="numeric"
            autoComplete="tel-national"
            value={f.phone}
            onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </div>
      </Field>
      <Field label="House / flat / floor">
        <input className={inputCls} value={f.line1} onChange={(e) => set("line1", e.target.value)} />
      </Field>
      <Field label="Street / area">
        <input className={inputCls} value={f.area} onChange={(e) => set("area", e.target.value)} placeholder="e.g. Main Road, Ward 5" />
      </Field>
      <Field label="Landmark (optional)">
        <input className={inputCls} value={f.landmark} onChange={(e) => set("landmark", e.target.value)} />
      </Field>
      <Field label="Pincode">
        <input
          className={inputCls}
          inputMode="numeric"
          value={f.pincode}
          onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
      </Field>
      <Field label="City">
        <input className={inputCls} value={f.city} onChange={(e) => set("city", e.target.value)} />
      </Field>
      <Field label="State">
        <input className={inputCls} value={f.state} onChange={(e) => set("state", e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
          Save and deliver here
        </button>
        {canCancel && (
          <button type="button" onClick={onDone} className="rounded-xl px-4 py-3 font-bold text-kart-muted hover:bg-kart-offwhite">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-[13px] font-semibold text-kart-muted">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
