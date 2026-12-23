"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { MAX_BOXES, MAX_BOX_ITEMS, MAX_BOX_QTY, MAX_KIDS_LIST, openBox, type BoxKind, type KidsLists, type ReadyBox } from "@/lib/boxes";
import { rupee } from "@/lib/format";
import { EmojiPicker } from "./EmojiPicker";
import { ProductPicker } from "./ProductPicker";
import { btnGhost, btnPrimary, Card, inputCls, PageHead, useAdminCatalog } from "./ui";

type All = Record<BoxKind, ReadyBox[]> & { kidsLists: KidsLists };

const KINDS: { kind: BoxKind; tab: string; one: string; icon: string; example: string }[] = [
  { kind: "kids", tab: "🎒 Kids corner", one: "snack box", icon: "🍱", example: "Monday snack box" },
  { kind: "gym", tab: "💪 Gym packs", one: "gym pack", icon: "💪", example: "Morning protein pack" },
  { kind: "diet", tab: "🥗 Diet baskets", one: "diet basket", icon: "🥗", example: "Light week basket" },
  { kind: "ration", tab: "🛒 Monthly ration", one: "ration basket", icon: "🛒", example: "Ration for 4 people" },
];

export function BoxesAdmin() {
  const [data, setData] = useState<All | null>(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<BoxKind>("kids");
  const load = useCallback(async () => {
    const r = await apiFetch<All>("/api/admin/boxes");
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  const save = async (body: object) => {
    const r = await apiFetch<All>("/api/admin/boxes", { method: "PATCH", body });
    if (r.ok) setData(r.data);
    return r.ok ? "" : r.error;
  };
  const k = KINDS.find((x) => x.kind === kind)!;
  return (
    <div className="max-w-4xl">
      <PageHead title="Kids corner & ready boxes" sub="A box is a few of your products sold together. Its price is always today's price of what is inside." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Which boxes">
        {KINDS.map((x) => (
          <button key={x.kind} type="button" aria-pressed={x.kind === kind} onClick={() => setKind(x.kind)} className={x.kind === kind ? btnPrimary : btnGhost}>{x.tab}</button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{error}</p>}
      {!data && !error && <p className="p-10 text-center text-kart-muted">Loading…</p>}
      {data && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Boxes key={kind} k={k} boxes={data[kind]} save={(boxes) => save({ kind, boxes })} />
          {kind === "kids" && (
            <>
              <PictureList title="Snack pictures" list="snacks" saved={data.kidsLists.snacks} save={save} />
              <PictureList title="Stationery pictures" list="stationery" saved={data.kidsLists.stationery} save={save} />
              <p className="text-sm text-kart-muted">
                Customers see this at <Link href="/kids" className="font-bold text-kart-green-dark underline">Kids corner</Link>. Anything you leave empty is hidden there. No pencils or notebooks yet? Add them under{" "}
                <Link href="/admin/products" className="font-bold text-kart-green-dark underline">Products</Link>, in Ready list, with your own price and stock.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Boxes({ k, boxes, save }: { k: (typeof KINDS)[number]; boxes: ReadyBox[]; save: (b: ReadyBox[]) => Promise<string> }) {
  const { products } = useAdminCatalog();
  const [edit, setEdit] = useState<ReadyBox | null>(null); // id "" is a new one
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (next: ReadyBox[], done: string) => {
    setBusy(true);
    const error = await save(next);
    setBusy(false);
    setMessage({ ok: !error, text: error || done });
    return !error;
  };
  const byId = (id: number) => products.find((p) => p.id === id);

  return (
    <Card title={`${k.one[0].toUpperCase()}${k.one.slice(1)}es`.replace(/(pack|basket)es$/, "$1s")}>
      {message && <p role={message.ok ? "status" : "alert"} className={`mb-3 text-sm font-semibold ${message.ok ? "text-kart-green-deep" : "text-red-700"}`}>{message.text}</p>}
      {boxes.length === 0 && !edit && <p className="mb-3 rounded-xl bg-kart-offwhite p-3 text-sm text-kart-muted">No {k.one} yet, so customers don&apos;t see any.</p>}
      {boxes.length > 0 && (
        <ul className="mb-3 divide-y divide-kart-line rounded-xl border border-kart-line">
          {boxes.map((b) => {
            const open = openBox(b, byId);
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                <span className="text-3xl" aria-hidden>{b.icon}</span>
                <span className="min-w-40 flex-1">
                  <b className="block text-base">{b.name}{open && ` · ${rupee(open.price)}`}</b>
                  <span className="text-xs text-kart-muted">{b.items.map((i) => `${i.qty} x ${byId(i.id)?.name ?? "not sold any more"}`).join(", ")}</span>
                  {!open && <span className="block text-xs font-bold text-red-700">Hidden: a product in it is not sold any more. Edit the box to fix it.</span>}
                  {!b.on && <span className="block text-xs font-bold text-amber-800">Switched off: customers don&apos;t see it.</span>}
                </span>
                <button type="button" className={btnGhost} disabled={busy} onClick={() => { setEdit(b); setMessage(null); }}>Edit</button>
                <button type="button" className={btnGhost} disabled={busy} onClick={() => void run(boxes.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)), b.on ? "Switched off." : "Switched on.")}>{b.on ? "Switch off" : "Switch on"}</button>
              </li>
            );
          })}
        </ul>
      )}
      {edit ? (
        <BoxForm
          key={edit.id}
          k={k}
          box={edit}
          busy={busy}
          onCancel={() => setEdit(null)}
          onDelete={edit.id ? async () => { if (await run(boxes.filter((x) => x.id !== edit.id), "Box deleted.")) setEdit(null); } : undefined}
          onSave={async (b) => { if (await run(b.id ? boxes.map((x) => (x.id === b.id ? b : x)) : [...boxes, b], b.on ? "Saved. Customers can see it now." : "Saved. It is switched off.")) setEdit(null); }}
        />
      ) : boxes.length < MAX_BOXES ? (
        <button type="button" className={btnPrimary} onClick={() => { setEdit({ id: "", name: "", nameTe: "", icon: k.icon, on: true, items: [] }); setMessage(null); }}>+ New {k.one}</button>
      ) : <p className="text-sm text-kart-muted">You have {MAX_BOXES}, the most there can be.</p>}
    </Card>
  );
}

function BoxForm({ k, box, busy, onSave, onCancel, onDelete }: { k: (typeof KINDS)[number]; box: ReadyBox; busy: boolean; onSave: (b: ReadyBox) => void; onCancel: () => void; onDelete?: () => void }) {
  const { products } = useAdminCatalog();
  const [f, setF] = useState(box);
  const [sure, setSure] = useState(false);
  const set = (x: Partial<ReadyBox>) => setF((s) => ({ ...s, ...x }));
  const open = openBox(f, (id) => products.find((p) => p.id === id));
  const qtyOf = (id: number) => f.items.find((i) => i.id === id)?.qty ?? 1;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(f); }} className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-2xl border-2 border-kart-green p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Name<input required className={`${inputCls} mt-1`} maxLength={40} placeholder={k.example} value={f.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="text-sm font-semibold">Name in Telugu (optional)<input className={`${inputCls} mt-1`} maxLength={40} value={f.nameTe} onChange={(e) => set({ nameTe: e.target.value })} /></label>
      </div>
      <div className="text-sm font-semibold">Picture<EmojiPicker value={f.icon} productName={f.name} onPick={(icon) => set({ icon })} /></div>
      <div className="text-sm font-semibold">What is inside</div>
      <ProductPicker
        ids={f.items.map((i) => i.id)}
        onChange={(ids) => set({ items: ids.map((id) => ({ id, qty: qtyOf(id) })) })}
        max={MAX_BOX_ITEMS}
        find="Find a product for the box"
        empty="Nothing inside yet. Search for your products below."
        qty={{ of: qtyOf, set: (id, qty) => set({ items: f.items.map((i) => (i.id === id ? { id, qty } : i)) }), max: MAX_BOX_QTY }}
      />
      {open && <p className="text-sm">Price today: <b>{rupee(open.price)}</b>. It follows your product prices by itself.</p>}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-5 accent-kart-green" checked={f.on} onChange={(e) => set({ on: e.target.checked })} />
        Customers can see it
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={btnPrimary} disabled={busy || !f.items.length}>Save box</button>
        <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
        {onDelete && <button type="button" className={`${btnGhost} text-red-700`} disabled={busy} onClick={() => (sure ? onDelete() : setSure(true))}>{sure ? "Yes, delete this box" : "Delete"}</button>}
      </div>
    </form>
  );
}

function PictureList({ title, list, saved, save }: { title: string; list: keyof KidsLists; saved: number[]; save: (body: object) => Promise<string> }) {
  const [ids, setIds] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <Card title={title}>
      <ProductPicker ids={ids} onChange={(x) => { setIds(x); setMessage(null); }} max={MAX_KIDS_LIST} find={`Find a product for ${title.toLowerCase()}`} empty="Nothing chosen, so Kids corner doesn't show this part." />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={btnPrimary}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const error = await save({ kidsLists: { [list]: ids } });
            setBusy(false);
            setMessage({ ok: !error, text: error || "Saved. Kids corner shows it now." });
          }}
        >
          Save {title.toLowerCase()}
        </button>
        {message && <span role={message.ok ? "status" : "alert"} className={`text-sm font-semibold ${message.ok ? "text-kart-green-deep" : "text-red-700"}`}>{message.text}</span>}
      </div>
    </Card>
  );
}
