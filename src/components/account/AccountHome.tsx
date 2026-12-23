"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { defaultAddress, formatAddress, useAccount, type Profile } from "@/lib/store/account";
import { useUser } from "@/lib/store/user";
import { saveEmail } from "@/lib/auth";
import { useWallet } from "@/lib/store/wallet";
import { useRehydrate } from "@/lib/store/wishlist";
import { useLang, useT } from "@/lib/i18n";
import { usePromotions } from "@/lib/promotions";
import { rupee } from "@/lib/format";
import { Field, GhostButton, Loading, PrimaryButton } from "@/components/account/ui";
import { LiteSwitch } from "@/components/easy/LiteMode";

const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ProfileForm({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const updateProfile = useAccount((s) => s.updateProfile);
  const setName = useUser((s) => s.setName);
  const user = useUser((s) => s.user);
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
      noValidate
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!valid) return;
        const name = form.name.trim();
        updateProfile({ ...form, name, email: form.email.trim() });
        setName(name);
        if (user) void saveEmail(form.email.trim());
        onDone();
      }}
    >
      <Field label="Full name" value={form.name} autoComplete="name" autoFocus error={tried ? errors.name : undefined}
        onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Field label="Mobile number" value={form.phone} inputMode="numeric" autoComplete="tel-national" maxLength={10}
        error={tried ? errors.phone : undefined}
        onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} />
      <Field label="Email (optional)" type="email" value={form.email} autoComplete="email"
        error={tried ? errors.email : undefined}
        onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <p className="-mt-1.5 text-xs text-kart-muted">{t("We email your receipts here.")}</p>
      <div className="flex gap-2">
        <PrimaryButton type="submit" className="flex-1 sm:flex-none">{t("Save")}</PrimaryButton>
        <GhostButton type="button" onClick={onDone} className="px-5">{t("Cancel")}</GhostButton>
      </div>
    </form>
  );
}

function Chevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-kart-muted" aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function Row({ href, icon, label, hint }: { href: string; icon: string; label: string; hint?: ReactNode }) {
  const t = useT();
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3.5 px-4 py-3 hover:bg-kart-offwhite active:bg-kart-mint">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kart-offwhite text-lg" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{t(label)}</span>
        {hint && <span className="block truncate text-[13px] text-kart-muted">{hint}</span>}
      </span>
      <Chevron />
    </Link>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return (
    <section className="mt-5">
      <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-kart-muted uppercase">{t(title)}</h2>
      <div className="divide-y divide-kart-line overflow-hidden rounded-2xl border border-kart-line bg-white">
        {children}
      </div>
    </section>
  );
}

function QuickTile({ href, icon, label, value }: { href: string; icon: string; label: string; value?: string }) {
  const t = useT();
  return (
    <Link
      href={href}
      className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-kart-line bg-white px-2 py-3.5 text-center hover:border-kart-green hover:shadow-kart active:bg-kart-mint"
    >
      <span className="text-2xl" aria-hidden>{icon}</span>
      <span className="text-[13px] leading-tight font-semibold">{t(label)}</span>
      {value && <span className="text-xs font-bold text-kart-green-dark">{value}</span>}
    </Link>
  );
}

function LanguageRow() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const opts = [
    { id: "en", label: "English" },
    { id: "te", label: "తెలుగు" },
  ] as const;
  return (
    <div className="flex min-h-14 items-center gap-3.5 px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kart-offwhite text-lg" aria-hidden>🌐</span>
      <span className="min-w-0 flex-1 font-semibold">{t("Language")}</span>
      <div role="radiogroup" aria-label={t("Language")} className="flex rounded-full bg-kart-offwhite p-1">
        {opts.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={lang === o.id}
            onClick={() => setLang(o.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${
              lang === o.id ? "bg-kart-green text-white shadow-kart" : "text-kart-muted"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AccountHome() {
  useRehydrate(useWallet);
  const { hydrated, profile, addresses, payments } = useAccount();
  const user = useUser((s) => s.user);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const logout = useUser((s) => s.logout);
  const balance = useWallet((s) => s.balance);
  const [editing, setEditing] = useState(false);
  const invite = usePromotions().data?.referral;
  const t = useT();
  if (!hydrated) return <Loading />;

  const home = defaultAddress({ addresses });
  const name = profile.name || user?.name || "";
  const phone = user?.phone || profile.phone;

  return (
    <div className="mx-auto max-w-2xl pb-6 md:mx-0">
      <h1 className="sr-only">{t("My Account")}</h1>

      {/* Profile card */}
      <div className="rounded-3xl bg-gradient-to-br from-kart-green to-kart-green-deep p-5 text-white shadow-kart-lg">
        {editing ? (
          <div className="rounded-2xl bg-white p-4 text-kart-ink">
            <ProfileForm profile={{ ...profile, name, phone }} onDone={() => setEditing(false)} />
          </div>
        ) : user || name ? (
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white text-2xl font-extrabold text-kart-green">
              {(name[0] ?? "👤").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-xl">{name || t("Add your name")}</b>
              {phone && <span className="block text-sm text-white/85">+91 {phone}</span>}
              {profile.email && <span className="block truncate text-sm text-white/85">{profile.email}</span>}
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="shrink-0 rounded-full bg-white/15 px-3.5 py-2 text-sm font-bold hover:bg-white/25"
            >
              {t("Edit")}
            </button>
          </div>
        ) : (
          <div>
            <b className="block text-xl">{t("Welcome to Pakkinti Basket")}</b>
            <p className="mt-1 text-sm text-white/85">{t("Log in to see your orders, wallet and saved addresses.")}</p>
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="mt-4 w-full rounded-xl bg-white py-3 font-bold text-kart-green-dark hover:bg-kart-mint sm:w-auto sm:px-8"
            >
              {t("Log in or sign up")}
            </button>
          </div>
        )}
      </div>

      {/* Quick tiles */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <QuickTile href="/account/orders" icon="📦" label="Your orders" />
        <QuickTile href="/wallet" icon="👛" label="Pakkinti Wallet" value={rupee(balance)} />
        <QuickTile href="/help" icon="💬" label="Need help?" />
      </div>

      {/* Delivery address */}
      <Link
        href="/account/addresses"
        className="mt-4 flex items-center gap-3.5 rounded-2xl bg-kart-mint p-4 hover:bg-kart-mint-2"
      >
        <span className="text-2xl" aria-hidden>📍</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-kart-green-dark">{t("Delivering to")}</span>
          <span className="block truncate font-semibold">
            {home ? `${t(home.label)} · ${formatAddress(home)}` : t("Add a delivery address")}
          </span>
        </span>
        <Chevron />
      </Link>

      <Group title="Your information">
        <Row href="/account/orders" icon="📦" label="My orders" hint={t("Track, reorder or get help")} />
        <Row href="/account/addresses" icon="🏠" label="Saved addresses" hint={t("{n} saved", { n: addresses.length })} />
        <Row href="/account/payments" icon="💳" label="Payment methods" hint={t("{n} saved", { n: payments.length })} />
        <Row href="/account/khata" icon="📒" label="Khata" hint={t("Buy now, pay at month end")} />
        <Row href="/account/family" icon="👨‍👩‍👧" label="Family account" hint={t("Shared address, wallet and orders")} />
        <Row href="/running-low" icon="🧺" label="Running low?" hint={t("Reminders before things finish")} />
        <Row href="/regular-list" icon="🗒️" label="My regular list" hint={t("Your monthly groceries in one tap")} />
        <Row href="/for-parents" icon="👵" label="Order for your parents" hint={t("Deliver to their house in Vuyyuru")} />
        <Row href="/wishlist" icon="❤️" label="Wishlist" />
        <Row href="/notifications" icon="🔔" label="Notifications" />
        <Row href="/offers" icon="🏷️" label="Offers & coupons" />
        {invite && <Row href="/invite" icon="🎁" label="Invite friends" hint={invite.referrerReward ? t("Get {amount} for each friend", { amount: rupee(invite.referrerReward) }) : t("Share your code")} />}
      </Group>

      <Group title="Preferences">
        <LanguageRow />
        <LiteSwitch />
      </Group>

      <Group title="Other information">
        <Row href="/account/complaints" icon="📝" label="Complaints" hint={t("Write to us with photos and see our replies")} />
        <Row href="/help" icon="❓" label="Help & FAQs" />
        <Row href="/about" icon="ℹ️" label="About Pakkinti Basket" />
        <Row href="/privacy" icon="🔒" label="Privacy policy" />
        <Row href="/terms" icon="📄" label="Terms of use" />
        <Row href="/delete-account" icon="🗑️" label="Delete account" />
      </Group>

      {user && (
        <button
          type="button"
          onClick={logout}
          className="mt-5 w-full rounded-2xl border border-kart-line bg-white py-3.5 font-bold text-red-600 hover:bg-red-50"
        >
          {t("Log out")}
        </button>
      )}
      <p className="mt-5 text-center text-xs text-kart-muted">Pakkinti Basket · v1.0</p>
    </div>
  );
}
