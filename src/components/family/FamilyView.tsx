"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { formatAddress, useAccount } from "@/lib/store/account";
import { monthSpend, RELATIONS, useFamily, useFamilyHydrated, type Relation } from "@/lib/store/family";
import { useNow, useOrders } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { useWallet, walletBalance } from "@/lib/store/wallet";
import { useRehydrate } from "@/lib/store/wishlist";

const phoneOk = (p: string) => /^[6-9]\d{9}$/.test(p);
const selectCls = "h-11 w-full rounded-xl border border-kart-line bg-white px-3 text-base outline-none focus:border-kart-green";

// One account for the whole family: shared address and wallet, and every order
// shows who placed it. Owners can set a monthly limit for each member.
export function FamilyView() {
  useRehydrate(useWallet);
  const t = useT();
  const ready = useFamilyHydrated();
  const f = useFamily();
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const txns = useWallet((s) => s.txns);
  const addresses = useAccount((s) => s.addresses);
  const setDefaultAddress = useAccount((s) => s.setDefaultAddress);
  const user = useUser((s) => s.user);
  const profile = useAccount((s) => s.profile);
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!ready) return <Loading />;

  if (!f.name) return <CreateFamily defaults={{ name: profile.name || user?.name || "", phone: profile.phone || user?.phone || "" }} />;

  const me = f.members.find((m) => m.id === f.meId);
  const isOwner = !!me?.owner;
  const home = addresses.find((a) => a.id === f.homeAddressId) ?? addresses.find((a) => a.isDefault);
  const invite = t("Join our family on Kart so we can all order groceries from one account. Family code: {code}", { code: f.code });
  const familyMonth = f.members.reduce((n, m) => n + (now ? monthSpend(orders, m.id, now) : 0), 0);

  return (
    <div>
      <PageTitle>👨‍👩‍👧 {t("Family account")}</PageTitle>

      <section className="rounded-3xl bg-gradient-to-br from-sky-100 to-kart-mint p-5">
        <p className="text-xs font-bold tracking-wide text-kart-green-dark uppercase">{t("Your family")}</p>
        <h2 className="text-2xl font-extrabold">{f.name}</h2>
        <p className="mt-1 text-sm text-kart-ink/80">
          {t("{n} members · {amount} ordered this month", { n: f.members.length, amount: rupee(familyMonth) })}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-white px-3 py-2 font-mono text-base font-bold tracking-wider">{f.code}</span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(invite).then(() => setCopied(true));
            }}
            className="rounded-xl bg-white px-3 py-2 text-sm font-bold text-kart-green-deep"
          >
            {copied ? t("Copied") : t("Copy invite")}
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(invite)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-[#25D366] px-3 py-2 text-sm font-bold text-white"
          >
            {t("Invite on WhatsApp")}
          </a>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-kart-line p-4">
          <p className="text-sm font-bold">🏠 {t("Family home address")}</p>
          {addresses.length ? (
            <>
              <select
                aria-label={t("Family home address")}
                value={home?.id ?? ""}
                onChange={(e) => {
                  f.setHome(e.target.value);
                  setDefaultAddress(e.target.value);
                }}
                className={`${selectCls} mt-2 text-sm`}
              >
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t(a.label)} · {a.line1}
                  </option>
                ))}
              </select>
              {home && <p className="mt-1.5 text-xs text-kart-muted">{formatAddress(home)}</p>}
            </>
          ) : (
            <Link href="/account/addresses" className="mt-1 block text-sm font-semibold text-kart-green">{t("Add a delivery address")} ›</Link>
          )}
        </div>
        <Link href="/wallet" className="rounded-2xl border border-kart-line p-4 hover:bg-kart-offwhite">
          <p className="text-sm font-bold">👛 {t("Shared Kart Wallet")}</p>
          <p className="mt-1 text-2xl font-extrabold">{rupee(walletBalance(txns))}</p>
          <p className="text-xs text-kart-muted">{t("Everyone in the family pays from the same wallet.")}</p>
        </Link>
      </div>

      <section className="mt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{t("Members")}</h2>
          {isOwner && !adding && (
            <button type="button" onClick={() => setAdding(true)} className="text-sm font-bold text-kart-green">
              + {t("Add member")}
            </button>
          )}
        </div>
        {adding && <AddMember onDone={() => setAdding(false)} />}
        <ul className="mt-2 overflow-hidden rounded-2xl border border-kart-line">
          {f.members.map((m) => {
            const spent = now ? monthSpend(orders, m.id, now) : 0;
            return (
              <li key={m.id} className="border-b border-kart-line p-3.5 last:border-b-0">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-kart-mint text-lg font-extrabold text-kart-green-deep">
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {m.name}{" "}
                      <span className="font-normal text-kart-muted">· {t(m.relation)}</span>
                      {m.owner && <span className="ml-1.5 rounded bg-kart-ink px-1.5 py-0.5 text-[11px] font-bold text-white">{t("Owner")}</span>}
                      {m.id === f.meId && <span className="ml-1.5 rounded bg-kart-mint px-1.5 py-0.5 text-[11px] font-bold text-kart-green-deep">{t("This phone")}</span>}
                    </p>
                    <p className="text-sm text-kart-muted">+91 {m.phone}</p>
                    <p className="mt-1 text-sm">
                      {t("{amount} this month", { amount: rupee(spent) })}
                      {m.limit ? ` · ${t("limit {amount}", { amount: rupee(m.limit) })}` : ""}
                    </p>
                    {m.limit ? (
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-kart-offwhite">
                        <div className={`h-full ${spent >= m.limit ? "bg-red-500" : "bg-kart-green"}`} style={{ width: `${Math.min(100, (spent / m.limit) * 100)}%` }} />
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 pl-14 text-sm">
                  {m.id !== f.meId && (
                    <button type="button" onClick={() => f.setMe(m.id)} className="rounded-lg bg-kart-offwhite px-2.5 py-1 font-semibold">
                      {t("I'm {name}", { name: m.name })}
                    </button>
                  )}
                  {isOwner && (
                    <label className="flex items-center gap-1.5 rounded-lg bg-kart-offwhite px-2.5 py-1">
                      <span className="text-kart-muted">{t("Monthly limit ₹")}</span>
                      <input
                        inputMode="numeric"
                        value={m.limit || ""}
                        placeholder={t("None")}
                        onChange={(e) => f.updateMember(m.id, { limit: Number(e.target.value.replace(/\D/g, "")) || undefined })}
                        className="w-16 bg-transparent font-semibold outline-none"
                        aria-label={t("Monthly limit for {name}", { name: m.name })}
                      />
                    </label>
                  )}
                  {isOwner && !m.owner && (
                    <button type="button" onClick={() => f.removeMember(m.id)} className="rounded-lg px-2.5 py-1 font-semibold text-red-600 hover:bg-red-50">
                      {t("Remove")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-kart-muted">
          {t("Members are saved on this phone for now. When Kart's server goes live, they can sign in on their own phones with the family code.")}
        </p>
        {isOwner &&
          (confirmDelete ? (
            <div className="mt-4 rounded-2xl bg-red-50 p-3 text-sm">
              <p className="font-semibold text-red-800">{t("Delete this family account? Orders stay in your history.")}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={f.leave} className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white">{t("Delete")}</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-lg px-3 py-1.5 font-semibold">{t("Cancel")}</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="mt-4 text-sm font-semibold text-red-600">
              {t("Delete family account")}
            </button>
          ))}
      </section>
    </div>
  );
}

function CreateFamily({ defaults }: { defaults: { name: string; phone: string } }) {
  const t = useT();
  const create = useFamily((s) => s.create);
  const [family, setFamily] = useState(defaults.name ? `${defaults.name}'s family` : "");
  const [name, setName] = useState(defaults.name);
  const [phone, setPhone] = useState(defaults.phone);
  const [tried, setTried] = useState(false);
  const ok = family.trim().length >= 2 && name.trim().length >= 2 && phoneOk(phone);
  return (
    <div>
      <PageTitle>👨‍👩‍👧 {t("Family account")}</PageTitle>
      <div className="rounded-3xl bg-gradient-to-br from-sky-100 to-kart-mint p-5">
        <h2 className="text-xl font-extrabold">{t("One account for the whole family")}</h2>
        <ul className="mt-2 grid gap-1.5 text-sm">
          {["Everyone orders to the same home address", "One shared Kart Wallet for payments and refunds", "See who ordered what, and set monthly limits for kids"].map((x) => (
            <li key={x}>✓ {t(x)}</li>
          ))}
        </ul>
      </div>
      <form
        className="mt-4 grid gap-3 rounded-3xl border border-kart-line p-5 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (ok) create(family, { name, phone });
        }}
      >
        <Field label="Family name" value={family} onChange={(e) => setFamily(e.target.value)} className="sm:col-span-2" error={tried && family.trim().length < 2 ? "Enter a family name" : undefined} />
        <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} error={tried && name.trim().length < 2 ? "Enter your name" : undefined} />
        <Field label="Mobile number" value={phone} inputMode="numeric" maxLength={10} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} error={tried && !phoneOk(phone) ? "Enter a valid 10-digit mobile number" : undefined} />
        <PrimaryButton type="submit" className="sm:col-span-2">{t("Create family account")}</PrimaryButton>
      </form>
    </div>
  );
}

function AddMember({ onDone }: { onDone: () => void }) {
  const t = useT();
  const add = useFamily((s) => s.addMember);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState<Relation>("Spouse");
  const [limit, setLimit] = useState("");
  const [tried, setTried] = useState(false);
  const ok = name.trim().length >= 2 && phoneOk(phone);
  return (
    <form
      className="mt-2 grid gap-3 rounded-2xl bg-kart-offwhite p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!ok) return;
        add({ name, phone, relation, limit: Number(limit) || undefined });
        onDone();
      }}
    >
      <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} error={tried && name.trim().length < 2 ? "Enter a name" : undefined} />
      <Field label="Mobile number" value={phone} inputMode="numeric" maxLength={10} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} error={tried && !phoneOk(phone) ? "Enter a valid 10-digit mobile number" : undefined} />
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">{t("Relation")}</span>
        <select value={relation} onChange={(e) => setRelation(e.target.value as Relation)} className={selectCls}>
          {RELATIONS.filter((r) => r !== "Self").map((r) => (
            <option key={r} value={r}>{t(r)}</option>
          ))}
        </select>
      </label>
      <Field label="Monthly limit ₹ (optional)" value={limit} inputMode="numeric" onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} />
      <div className="flex gap-2 sm:col-span-2">
        <PrimaryButton type="submit">{t("Add member")}</PrimaryButton>
        <button type="button" onClick={onDone} className="rounded-xl px-4 font-semibold text-kart-muted">{t("Cancel")}</button>
      </div>
    </form>
  );
}
