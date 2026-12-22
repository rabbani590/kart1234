"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Field, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { formatAddress, useAccount } from "@/lib/store/account";
import { RELATIONS, useFamily, useFamilyHydrated, type Member, type Relation } from "@/lib/store/family";
import { useUser } from "@/lib/store/user";
import { useWallet } from "@/lib/store/wallet";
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
  const balance = useWallet((s) => s.balance);
  const addresses = useAccount((s) => s.addresses);
  const setDefaultAddress = useAccount((s) => s.setDefaultAddress);
  const user = useUser((s) => s.user);
  const profile = useAccount((s) => s.profile);
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const { load } = f;
  useEffect(() => {
    if (user) void load();
  }, [user, load]);
  if (!ready) return <Loading />;
  if (!user) {
    return (
      <div>
        <PageTitle>👨‍👩‍👧 {t("Family account")}</PageTitle>
        <div className="rounded-3xl border border-kart-line p-8 text-center">
          <p className="font-semibold">{t("Log in to use a family account")}</p>
          <PrimaryButton type="button" className="mt-4" onClick={() => setLoginOpen(true)}>{t("Log in or sign up")}</PrimaryButton>
        </div>
      </div>
    );
  }
  const run = async (change: Promise<string | null>) => setError((await change) ?? "");
  const refreshWallet = () => useWallet.getState().load();

  if (!f.name) return <CreateFamily defaults={{ name: profile.name || user?.name || "", phone: user.phone }} />;

  const me = f.members.find((m) => m.id === f.meId);
  const isOwner = f.isOwner && !!me?.owner;
  const shared = f.homeAddress;
  const home = (shared && addresses.find((a) => a.line1 === shared.line1 && a.pincode === shared.pincode)) || addresses.find((a) => a.isDefault);
  const invite = t("Join our family on Pakkinti Basket so we can all order groceries from one account. Family code: {code}", { code: f.code });
  const familyMonth = f.spentThisMonth;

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
          {!f.isOwner ? (
            <p className="mt-2 text-sm text-kart-muted">{shared ? formatAddress({ ...shared, id: "family" }) : t("The owner has not picked a home address yet.")}</p>
          ) : addresses.length ? (
            <>
              <select
                aria-label={t("Family home address")}
                value={home?.id ?? ""}
                onChange={(e) => {
                  const picked = addresses.find((a) => a.id === e.target.value);
                  if (!picked) return;
                  void run(f.setHome(picked));
                  setDefaultAddress(picked.id);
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
          <p className="text-sm font-bold">👛 {t("Shared Pakkinti Wallet")}</p>
          <p className="mt-1 text-2xl font-extrabold">{rupee(balance)}</p>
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
            const spent = m.spent ?? 0;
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
                      {!m.joined && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">{t("Not joined yet")}</span>}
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
                  {f.isOwner && m.id !== f.meId && (
                    <button type="button" onClick={() => f.setMe(m.id)} className="rounded-lg bg-kart-offwhite px-2.5 py-1 font-semibold">
                      {t("I'm {name}", { name: m.name })}
                    </button>
                  )}
                  {isOwner && (
                    <LimitInput key={`${m.id}-${m.limit ?? 0}`} member={m} onSave={(limit) => void run(f.updateMember(m.id, { limit }))} />
                  )}
                  {isOwner && !m.owner && (
                    <button type="button" onClick={() => void run(f.removeMember(m.id))} className="rounded-lg px-2.5 py-1 font-semibold text-red-600 hover:bg-red-50">
                      {t("Remove")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-kart-muted">
          {t("Each person logs in on their own phone with the number added here, then joins with the family code.")}
        </p>
        {error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">{t(error)}</p>}
        {(isOwner || !f.isOwner) &&
          (confirmDelete ? (
            <div className="mt-4 rounded-2xl bg-red-50 p-3 text-sm">
              <p className="font-semibold text-red-800">{t(isOwner ? "Delete this family account? Orders stay in your history." : "Leave this family? You will use your own wallet again.")}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => void run(f.leave().then((e) => (void refreshWallet(), e)))} className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white">{t(isOwner ? "Delete" : "Leave")}</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-lg px-3 py-1.5 font-semibold">{t("Cancel")}</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="mt-4 text-sm font-semibold text-red-600">
              {t(isOwner ? "Delete family account" : "Leave family")}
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
  const [tried, setTried] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = family.trim().length >= 2 && name.trim().length >= 2;
  return (
    <div>
      <PageTitle>👨‍👩‍👧 {t("Family account")}</PageTitle>
      <div className="rounded-3xl bg-gradient-to-br from-sky-100 to-kart-mint p-5">
        <h2 className="text-xl font-extrabold">{t("One account for the whole family")}</h2>
        <ul className="mt-2 grid gap-1.5 text-sm">
          {["Everyone orders to the same home address", "One shared Pakkinti Wallet for payments and refunds", "See who ordered what, and set monthly limits for kids"].map((x) => (
            <li key={x}>✓ {t(x)}</li>
          ))}
        </ul>
      </div>
      <form
        className="mt-4 grid gap-3 rounded-3xl border border-kart-line p-5 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setTried(true);
          if (!ok || busy) return;
          setBusy(true);
          setError((await create(family.trim(), name.trim())) ?? "");
          setBusy(false);
        }}
      >
        <Field label="Family name" value={family} onChange={(e) => setFamily(e.target.value)} className="sm:col-span-2" error={tried && family.trim().length < 2 ? "Enter a family name" : undefined} />
        <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} error={tried && name.trim().length < 2 ? "Enter your name" : undefined} />
        <p className="self-end pb-3 text-sm text-kart-muted">+91 {defaults.phone}</p>
        <PrimaryButton type="submit" className="sm:col-span-2">{t("Create family account")}</PrimaryButton>
        {error && <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">{t(error)}</p>}
      </form>
      <JoinFamily phone={defaults.phone} />
    </div>
  );
}

// Saved when you leave the box, not on every key press.
function LimitInput({ member, onSave }: { member: Member; onSave: (limit: number) => void }) {
  const t = useT();
  const [text, setText] = useState(member.limit ? String(member.limit) : "");
  return (
    <label className="flex items-center gap-1.5 rounded-lg bg-kart-offwhite px-2.5 py-1">
      <span className="text-kart-muted">{t("Monthly limit ₹")}</span>
      <input
        inputMode="numeric"
        value={text}
        maxLength={6}
        placeholder={t("None")}
        onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => Number(text) !== (member.limit ?? 0) && onSave(Number(text))}
        className="w-16 bg-transparent font-semibold outline-none"
        aria-label={t("Monthly limit for {name}", { name: member.name })}
      />
    </label>
  );
}

function JoinFamily({ phone }: { phone: string }) {
  const t = useT();
  const join = useFamily((s) => s.join);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="mt-4 rounded-3xl border border-kart-line p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!code.trim()) return;
        const err = await join(code);
        setError(err ?? "");
        if (err) return;
        void useWallet.getState().load(); // now the family's wallet
        const home = useFamily.getState().homeAddress;
        const { addresses, addAddress } = useAccount.getState();
        if (home && !addresses.some((a) => a.line1 === home.line1 && a.pincode === home.pincode)) addAddress({ ...home, isDefault: true });
      }}
    >
      <h2 className="font-bold">{t("Have a family code?")}</h2>
      <p className="mt-1 text-sm text-kart-muted">{t("Ask the family owner to add your number {phone} first.", { phone: `+91 ${phone}` })}</p>
      <div className="mt-3 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="PB-"
          maxLength={20}
          autoCapitalize="characters"
          aria-label={t("Family code")}
          className="h-11 min-w-0 flex-1 rounded-xl border border-kart-line px-3.5 font-mono text-base tracking-wider outline-none focus:border-kart-green"
        />
        <PrimaryButton type="submit">{t("Join")}</PrimaryButton>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{t(error)}</p>}
    </form>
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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = name.trim().length >= 2 && phoneOk(phone);
  return (
    <form
      className="mt-2 grid gap-3 rounded-2xl bg-kart-offwhite p-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setTried(true);
        if (!ok || busy) return;
        setBusy(true);
        const err = await add({ name: name.trim(), phone, relation, limit: Number(limit) || undefined });
        setBusy(false);
        if (err) setError(err);
        else onDone();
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
      {error && <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">{t(error)}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <PrimaryButton type="submit">{t("Add member")}</PrimaryButton>
        <button type="button" onClick={onDone} className="rounded-xl px-4 font-semibold text-kart-muted">{t("Cancel")}</button>
      </div>
    </form>
  );
}
