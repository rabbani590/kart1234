"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { btnPrimary, Card, inputCls, PageHead, useAdminCatalog } from "./ui";

type Rules = { on: boolean; referrerReward: number; friendReward: number; minOrder: number };
type Person = { id: string; name: string; phone: string };
type Promotions = {
  featured: { title: string; titleTe: string; ids: number[] };
  referral: Rules;
  codesShown: boolean;
  referrals?: { total: number; rewarded: number; paid: number; latest: { friend: Person; referrer: Person; at: number; rewardedAt: number | null; paid: number }[] };
};
const MAX = 20;

export function PromotionsAdmin() {
  const [data, setData] = useState<Promotions | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<Promotions>("/api/admin/promotions");
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  return (
    <div className="max-w-4xl">
      <PageHead title="Promotions" sub="Products to show first on the home page, and rewards for customers who invite friends." />
      {error && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{error}</p>}
      {!data && !error && <p className="p-10 text-center text-kart-muted">Loading…</p>}
      {data && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Featured saved={data.featured} />
          <Referral saved={data.referral} codesShown={data.codesShown} />
          {data.referrals && data.referrals.total > 0 && <Results r={data.referrals} />}
        </div>
      )}
    </div>
  );
}

/** Saves one part and says how it went. */
function useSave() {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (body: object, done: string) => {
    setBusy(true);
    const r = await apiFetch<Promotions>("/api/admin/promotions", { method: "PATCH", body });
    setBusy(false);
    setState({ ok: r.ok, text: r.ok ? done : r.error });
    return r.ok ? r.data : null;
  };
  const message = state && <span role={state.ok ? "status" : "alert"} className={`text-sm font-semibold ${state.ok ? "text-kart-green-deep" : "text-red-700"}`}>{state.text}</span>;
  return { save, busy, message, clear: () => setState(null) };
}

function Featured({ saved }: { saved: Promotions["featured"] }) {
  const { products } = useAdminCatalog();
  const [f, setF] = useState(saved);
  const [q, setQ] = useState("");
  const { save, busy, message, clear } = useSave();
  const set = (x: Partial<typeof f>) => {
    setF((s) => ({ ...s, ...x }));
    clear();
  };
  const chosen = f.ids.flatMap((id) => products.find((p) => p.id === id) ?? []);
  const word = q.trim().toLowerCase();
  const found = word ? products.filter((p) => !f.ids.includes(p.id) && `${p.name} ${p.brand ?? ""}`.toLowerCase().includes(word)).slice(0, 8) : [];
  const move = (id: number, by: number) => {
    const ids = [...f.ids];
    const i = ids.indexOf(id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    set({ ids });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await save({ featured: f }, f.ids.length ? "Saved. The row is on the home page." : "Saved. The home page has no featured row.");
    if (r) setF(r.featured);
  };
  const small = "grid size-9 shrink-0 place-items-center rounded-lg border border-kart-line bg-white font-bold hover:bg-kart-offwhite disabled:opacity-30";

  return (
    <Card title="Featured products">
      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Heading<input className={`${inputCls} mt-1`} maxLength={40} placeholder="Featured products" value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
          <label className="text-sm font-semibold">Heading in Telugu (optional)<input className={`${inputCls} mt-1`} maxLength={40} value={f.titleTe} onChange={(e) => set({ titleTe: e.target.value })} /></label>
        </div>
        {chosen.length === 0 && <p className="rounded-xl bg-kart-offwhite p-3 text-sm text-kart-muted">No products chosen, so the home page doesn&apos;t show this row.</p>}
        {chosen.length > 0 && (
          <ol className="divide-y divide-kart-line rounded-xl border border-kart-line">
            {chosen.map((p, i) => (
              <li key={p.id} className="flex items-center gap-2 p-2 text-sm">
                <span className="text-2xl" aria-hidden>{p.icon}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{p.name}</b>
                  <span className="text-xs text-kart-muted">{p.unit} · {rupee(p.price)}{p.stock <= 0 && " · out of stock"}</span>
                </span>
                <button type="button" className={small} disabled={i === 0} aria-label={`Move ${p.name} up`} onClick={() => move(p.id, -1)}>↑</button>
                <button type="button" className={small} disabled={i === chosen.length - 1} aria-label={`Move ${p.name} down`} onClick={() => move(p.id, 1)}>↓</button>
                <button type="button" className={small} aria-label={`Remove ${p.name}`} onClick={() => set({ ids: f.ids.filter((x) => x !== p.id) })}>✕</button>
              </li>
            ))}
          </ol>
        )}
        {f.ids.length < MAX ? (
          <div>
            <input
              type="search"
              className={inputCls}
              aria-label="Find a product to feature"
              placeholder="Find a product to add"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            />
            {word && found.length === 0 && <p className="mt-2 text-sm text-kart-muted">No product matches.</p>}
            {found.length > 0 && (
              <ul className="mt-2 divide-y divide-kart-line rounded-xl border border-kart-line">
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="flex w-full items-center gap-2 p-2 text-left text-sm hover:bg-kart-mint" onClick={() => { set({ ids: [...f.ids, p.id] }); setQ(""); }}>
                      <span className="text-2xl" aria-hidden>{p.icon}</span>
                      <span className="min-w-0 flex-1 truncate"><b>{p.name}</b> <span className="text-kart-muted">{p.unit}</span></span>
                      <span className="font-bold text-kart-green">Add</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : <p className="text-sm text-kart-muted">You have chosen {MAX}, the most the row can hold.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={btnPrimary} disabled={busy}>Save featured products</button>
          {message}
        </div>
      </form>
    </Card>
  );
}

function Referral({ saved, codesShown }: { saved: Rules; codesShown: boolean }) {
  const text = (r: Rules) => ({ on: r.on, referrerReward: String(r.referrerReward || ""), friendReward: String(r.friendReward || ""), minOrder: String(r.minOrder || "") });
  const [f, setF] = useState(() => text(saved));
  const { save, busy, message, clear } = useSave();
  const set = (x: Partial<typeof f>) => {
    setF((s) => ({ ...s, ...x }));
    clear();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await save(
      { referral: { on: f.on, referrerReward: Number(f.referrerReward), friendReward: Number(f.friendReward), minOrder: Number(f.minOrder) } },
      f.on ? "Saved. Customers can invite friends now." : "Saved. Inviting friends is off.",
    );
    if (r) setF(text(r.referral));
  };
  const amount = (label: string, key: "referrerReward" | "friendReward" | "minOrder", max: number) => (
    <label className="text-sm font-semibold">
      {label}
      <input className={`${inputCls} mt-1`} type="number" inputMode="numeric" min={0} max={max} step={1} placeholder="0" value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  return (
    <Card title="Refer a friend">
      <p className="mb-3 text-sm text-kart-muted">
        A customer shares their code. When the friend&apos;s first order is delivered, both get the reward in their Pakkinti Wallet. You pay these rewards, so nothing is on until you choose the amounts.
      </p>
      {codesShown && (
        <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <b>Set up SMS login first.</b> Login codes are still shown on the screen, so anyone could make extra accounts to collect rewards.
        </p>
      )}
      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <div className="grid gap-3 sm:grid-cols-3">
          {amount("Reward for the customer who invites (₹)", "referrerReward", 500)}
          {amount("Reward for the new friend (₹)", "friendReward", 500)}
          {amount("Smallest first order that counts (₹)", "minOrder", 10000)}
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-5 accent-kart-green" checked={f.on} onChange={(e) => set({ on: e.target.checked })} />
          Customers can invite friends
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={btnPrimary} disabled={busy}>Save referrals</button>
          {message}
        </div>
      </form>
    </Card>
  );
}

function Results({ r }: { r: NonNullable<Promotions["referrals"]> }) {
  const who = (p: Person) => p.name || p.phone;
  return (
    <Card title="How referrals are doing">
      <p className="text-sm">{r.total} {r.total === 1 ? "friend" : "friends"} joined, {r.rewarded} got their first order, {rupee(r.paid)} paid in rewards.</p>
      <ul className="mt-2 divide-y divide-kart-line">
        {r.latest.map((x) => (
          <li key={x.friend.id} className="flex flex-wrap justify-between gap-x-3 py-2 text-sm">
            <span><b>{who(x.friend)}</b> <span className="text-kart-muted">invited by {who(x.referrer)}</span></span>
            <span className="text-kart-muted">{x.rewardedAt ? `${rupee(x.paid)} paid` : "waiting for the first delivery"}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
