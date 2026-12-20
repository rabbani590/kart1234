"use client";

import Link from "next/link";
import { useState } from "react";
import { defaultAddress, formatAddress, useAccount, type Profile } from "@/lib/store/account";
import { Field, GhostButton, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { useT } from "@/lib/i18n";

const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ProfileForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const updateProfile = useAccount((s) => s.updateProfile);
  const t = useT();
  const [form, setForm] = useState(profile);
  const [tried, setTried] = useState(false);
  const errors = {
    name: form.name.trim() ? undefined : "Enter your name",
    phone: PHONE_RE.test(form.phone) ? undefined : "Enter a 10-digit mobile number",
    email: !form.email || EMAIL_RE.test(form.email) ? undefined : "Enter a valid email",
  };
  const valid = !errors.name && !errors.phone && !errors.email;

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!valid) return;
        updateProfile({ ...form, name: form.name.trim(), email: form.email.trim() });
        onDone();
      }}
    >
      <Field label="Full name" value={form.name} autoComplete="name" error={tried ? errors.name : undefined}
        onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Field label="Mobile number" value={form.phone} inputMode="numeric" autoComplete="tel-national" maxLength={10}
        error={tried ? errors.phone : undefined}
        onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} />
      <Field label="Email (optional)" type="email" value={form.email} autoComplete="email" className="sm:col-span-2"
        error={tried ? errors.email : undefined}
        onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <div className="flex gap-2 sm:col-span-2">
        <PrimaryButton type="submit">{t("Save")}</PrimaryButton>
        <GhostButton type="button" onClick={onDone}>
          {t("Cancel")}
        </GhostButton>
      </div>
    </form>
  );
}

const tile = "flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-4 hover:border-kart-green hover:shadow-kart";

export function AccountHome() {
  const { hydrated, profile, addresses, payments } = useAccount();
  const [editing, setEditing] = useState(false);
  const t = useT();
  if (!hydrated) return <Loading />;

  const home = defaultAddress({ addresses });
  const hasProfile = !!profile.name;

  return (
    <div>
      <PageTitle>{t("My Account")}</PageTitle>

      <div className="rounded-3xl bg-kart-mint p-5">
        {editing || !hasProfile ? (
          <>
            {!editing && <p className="mb-3 text-sm text-kart-muted">{t("Add your details so the delivery partner can reach you.")}</p>}
            <ProfileForm profile={profile} onDone={() => setEditing(false)} />
          </>
        ) : (
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-kart-green text-xl font-extrabold text-white">
              {profile.name[0]?.toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-lg">{profile.name}</b>
              <span className="block text-sm text-kart-muted">
                +91 {profile.phone}
                {profile.email && ` · ${profile.email}`}
              </span>
            </div>
            <GhostButton type="button" onClick={() => setEditing(true)}>
              {t("Edit")}
            </GhostButton>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Link href="/account/orders" className={tile}>
          <span className="text-2xl" aria-hidden>📦</span>
          <span><b className="block">{t("My orders")}</b>
            <small className="text-kart-muted">{t("Track and reorder")}</small></span>
        </Link>
        <Link href="/account/addresses" className={tile}>
          <span className="text-2xl" aria-hidden>📍</span>
          <span><b className="block">{t("Saved addresses")}</b>
            <small className="text-kart-muted">{t("{n} saved", { n: addresses.length })}</small></span>
        </Link>
        <Link href="/account/payments" className={tile}>
          <span className="text-2xl" aria-hidden>💳</span>
          <span><b className="block">{t("Payment methods")}</b>
            <small className="text-kart-muted">{t("{n} saved", { n: payments.length })}</small></span>
        </Link>
      </div>

      <div className="mt-4 rounded-2xl border border-kart-line p-4">
        <div className="flex items-center justify-between">
          <b>{t("Delivering to")}</b>
          <Link href="/account/addresses" className="text-sm font-semibold text-kart-green-dark hover:underline">
            {t(home ? "Change" : "Add address")}
          </Link>
        </div>
        <p className="mt-1 text-sm text-kart-muted">
          {home ? <><b className="text-kart-ink">{t(home.label)}</b> · {formatAddress(home)}</> : t("No saved address yet.")}
        </p>
      </div>
    </div>
  );
}
