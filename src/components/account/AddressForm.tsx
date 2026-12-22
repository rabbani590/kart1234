"use client";

import { useState } from "react";
import type { Address, AddressLabel } from "@/lib/types";
import { DEFAULT_CITY, DEFAULT_PINCODE, DEFAULT_STATE, useAccount, type AddressInput } from "@/lib/store/account";
import { Field, GhostButton, PrimaryButton } from "@/components/account/ui";
import { useUser } from "@/lib/store/user";
import { useT } from "@/lib/i18n";
import { nearArea } from "@/lib/live-map";
import { useAreas } from "@/lib/store/areas";
import { areaForAddress, notServedText, serviceAreas, serviceMandals } from "@/lib/data/serviceability";
import { MarkHouse } from "@/components/account/MarkHouse";

const LABELS: AddressLabel[] = ["Home", "Work", "Parents", "Other"];

export const labelIcon = (l: AddressLabel) => ({ Home: "🏠", Work: "🏢", Parents: "👵", Other: "📍" })[l] ?? "📍";

// Add or edit one address. Reusable from checkout: pass onSaved to get the new id.
export function AddressForm({
  address,
  onDone,
  onSaved,
  forParents = false,
}: {
  forParents?: boolean; // new address for parents / family elsewhere: empty name and phone, label Parents
  address?: Address;
  onDone: () => void;
  onSaved?: (id: string) => void;
}) {
  const { addAddress, updateAddress, profile, addresses } = useAccount();
  const user = useUser((s) => s.user);
  const t = useT();
  const [form, setForm] = useState<AddressInput>(
    address ?? {
      label: forParents ? "Parents" : "Home",
      name: forParents ? "" : profile.name || user?.name || "",
      phone: forParents ? "" : profile.phone || user?.phone || "", // they just logged in with it
      line1: "",
      area: "",
      landmark: "",
      city: DEFAULT_CITY,
      state: DEFAULT_STATE,
      pincode: DEFAULT_PINCODE,
      isDefault: addresses.length === 0 && !forParents,
    },
  );
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<AddressInput>) => setForm((f) => ({ ...f, ...patch }));

  const errors: Partial<Record<keyof AddressInput, string>> = {
    name: form.name.trim() ? undefined : "Enter the receiver's name",
    phone: /^[6-9]\d{9}$/.test(form.phone) ? undefined : "Enter a 10-digit mobile number",
    line1: form.line1.trim() ? undefined : "Enter house or flat number",
    area: form.area.trim() ? undefined : "Enter street or area",
    city: form.city.trim() ? undefined : "Enter city",
    state: form.state.trim() ? undefined : "Enter state",
    pincode: /^[1-9]\d{5}$/.test(form.pincode) ? undefined : "Enter a 6-digit pincode",
  };
  useAreas((s) => s.added); // towns the admin added count too
  const servedArea = areaForAddress(form.pincode, `${form.line1}, ${form.area}, ${form.city}`);
  const err = (k: keyof AddressInput) => (tried ? errors[k] : undefined);

  return (
    <form
      noValidate
      className="grid gap-3 rounded-3xl border border-kart-line bg-white p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (Object.values(errors).some(Boolean)) return;
        const clean = {
          ...form,
          name: form.name.trim(),
          line1: form.line1.trim(),
          area: form.area.trim(),
          landmark: form.landmark?.trim() || undefined,
          city: form.city.trim(),
          // A mark left over from another village would send the rider the wrong way.
          spot: form.spot && servedArea && !nearArea(form.spot, servedArea) ? undefined : form.spot,
          state: form.state.trim(),
        };
        let id = address?.id;
        if (id) updateAddress(id, clean);
        else id = addAddress(clean);
        onSaved?.(id);
        onDone();
      }}
    >
      {form.label === "Parents" && (
        <p className="rounded-2xl bg-rose-50 p-3 text-sm sm:col-span-2">
          👵 {t("Living in another town? Add your parents' house here. We deliver to them, call them before we arrive, and you pay from your phone.")}
        </p>
      )}
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-semibold">{t("Save as")}</legend>
        <div className="flex flex-wrap gap-2">
          {LABELS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={form.label === l}
              onClick={() => set({ label: l })}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${
                form.label === l ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line hover:border-kart-green"
              }`}
            >
              {labelIcon(l)} {t(l)}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="House / flat / floor" value={form.line1} autoComplete="address-line1" error={err("line1")}
        onChange={(e) => set({ line1: e.target.value })} className="sm:col-span-2" />
      <Field label="Street, area or locality" value={form.area} autoComplete="address-line2" error={err("area")}
        onChange={(e) => set({ area: e.target.value })} className="sm:col-span-2" />
      <Field label="Landmark (optional)" value={form.landmark ?? ""} onChange={(e) => set({ landmark: e.target.value })}
        className="sm:col-span-2" />
      <Field label="City" value={form.city} autoComplete="address-level2" error={err("city")}
        onChange={(e) => set({ city: e.target.value })} />
      <Field label="State" value={form.state} autoComplete="address-level1" error={err("state")}
        onChange={(e) => set({ state: e.target.value })} />
      <Field label="Pincode" value={form.pincode} inputMode="numeric" maxLength={6} autoComplete="postal-code"
        error={err("pincode")} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "") })} />
      {/^[1-9]\d{5}$/.test(form.pincode) && !servedArea ? (
        <p className="self-end text-[13px] font-semibold text-amber-700">
          {t(notServedText(form.pincode))} {t("We deliver in {places}.", { places: serviceMandals.map((m) => t(m)).join(", ") })}
        </p>
      ) : (
        <div className="hidden sm:block" />
      )}
      <Field label="Receiver's name" value={form.name} autoComplete="name" error={err("name")}
        onChange={(e) => set({ name: e.target.value })} />
      <Field label="Receiver's mobile" value={form.phone} inputMode="numeric" maxLength={10} autoComplete="tel-national"
        error={err("phone")} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, "") })} />
      <MarkHouse spot={form.spot} area={servedArea ?? serviceAreas[0]} onChange={(spot) => set({ spot })} />
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="h-4 w-4 accent-kart-green" checked={!!form.isDefault}
          onChange={(e) => set({ isDefault: e.target.checked })} />
        {t("Make this my default address")}
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <PrimaryButton type="submit">{t(address ? "Save changes" : "Save address")}</PrimaryButton>
        <GhostButton type="button" onClick={onDone}>
          {t("Cancel")}
        </GhostButton>
      </div>
    </form>
  );
}
