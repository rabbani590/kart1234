"use client";

// Restaurants, vegetable shops, medical shops and others that sell their own items through
// Pakkinti Basket: add one, check its licence, and look after its items.
import { useState, type FormEvent, type ReactNode } from "react";
import { ShopItemsAdmin } from "@/components/admin/ShopItemsAdmin";
import { AreaPicker, digits, useStores, type AdminShop, type Area } from "@/components/admin/StoresAdmin";
import { apiFetch } from "@/lib/backend";
import { kindInfo, LICENCE_NAME, SHOP_KINDS, type ShopKind } from "@/lib/shops";
import { hourLabel } from "@/lib/store-rules";
import { PhotoField } from "./PhotoField";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

export function LocalShopsAdmin() {
  const { data, error, load } = useStores();
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Local shops"
        sub="Restaurants, vegetable shops, medical shops and others with their own items and prices. What you owe each shop is on the Money to pay page."
        action={
          data && !adding && (
            <button type="button" className={btnPrimary} onClick={() => setAdding(true)}>
              + Add a shop
            </button>
          )
        }
      />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{notice}</p>}
      {!data && !error && <p className="text-kart-muted">Loading…</p>}
      {data && (
        <div className="space-y-4">
          {adding && (
            <AddShop
              areas={data.areas}
              onCancel={() => setAdding(false)}
              onAdded={(s, password) => {
                setAdding(false);
                setNotice(`${s.name} is added. Owner login for the Partner app: phone ${s.owner.phone}, password ${password}. Write the password down, it isn't shown again. The owner picks a new one at first login.`);
                void load();
              }}
            />
          )}
          {!data.shops.length && !adding && (
            <div className="rounded-2xl bg-white p-10 text-center shadow-kart">
              <div className="text-5xl" aria-hidden>🏪</div>
              <p className="mt-2 font-bold">No local shops yet</p>
              <p className="text-sm text-kart-muted">Add the first one. You need its name, address, phone, owner and licence number.</p>
            </div>
          )}
          {[...data.shops].sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt - a.createdAt).map((s) => (
            <ShopCard key={s.id} s={s} areas={data.areas} reload={load} onNotice={setNotice} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- The shop's details, for a new shop and for changes ----------

type Details = {
  kind: ShopKind;
  name: string;
  homeAreaId: string;
  address: string;
  phone: string;
  licence: string;
  legalName: string;
  gstin: string;
  pharmacist: string;
  openHour: number;
  closeHour: number;
  prepMinutes: string;
  map: string; // "16.3712, 80.8461"
  areaIds: string[];
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);

const blank: Details = {
  kind: "restaurant",
  name: "",
  homeAreaId: "",
  address: "",
  phone: "",
  licence: "",
  legalName: "",
  gstin: "",
  pharmacist: "",
  openHour: 9,
  closeHour: 21,
  prepMinutes: String(kindInfo("restaurant")!.prepMinutes),
  map: "",
  areaIds: [],
};

const detailsOf = (s: AdminShop): Details => ({
  kind: s.kind,
  name: s.name,
  homeAreaId: s.homeAreaId,
  address: s.address,
  phone: s.phone,
  licence: s.licence,
  legalName: s.legalName,
  gstin: s.gstin,
  pharmacist: s.pharmacist,
  openHour: s.openHour,
  closeHour: s.closeHour,
  prepMinutes: String(s.prepMinutes),
  map: s.lat !== null && s.lng !== null ? `${s.lat}, ${s.lng}` : "",
  areaIds: s.areaIds,
});

/** What the server takes, or a sentence saying what is wrong. */
function toBody(f: Details): Record<string, unknown> | string {
  const { map, prepMinutes, ...rest } = f;
  const parts = map.split(",").map((x) => Number(x.trim()));
  if (map.trim() && (parts.length !== 2 || parts.some((n) => !Number.isFinite(n)))) return "Type the map location as two numbers, like 16.3712, 80.8461, or leave it blank.";
  return { ...rest, prepMinutes: Number(prepMinutes) || 0, ...(map.trim() ? { lat: parts[0], lng: parts[1] } : { lat: null, lng: null }) };
}

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block text-sm font-semibold ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-kart-muted">{hint}</span>}
    </label>
  );
}

function DetailsForm({ f, set, areas }: { f: Details; set: (change: Partial<Details>) => void; areas: Area[] }) {
  const k = kindInfo(f.kind)!;
  const pickHome = (id: string) => {
    // Most shops deliver around their own town: start with its mandal.
    const mandal = areas.find((a) => a.id === id)?.mandal;
    set({ homeAreaId: id, ...(f.areaIds.length ? {} : { areaIds: areas.filter((a) => a.mandal === mandal).map((a) => a.id) }) });
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type of shop">
          <select className={inputCls} value={f.kind} onChange={(e) => set({ kind: e.target.value as ShopKind, prepMinutes: String(kindInfo(e.target.value)!.prepMinutes), licence: "" })}>
            {SHOP_KINDS.map((x) => (
              <option key={x.id} value={x.id}>{x.icon} {x.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Shop name">
          <input className={inputCls} required maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Town or village it is in">
          <select className={inputCls} required value={f.homeAreaId} onChange={(e) => pickHome(e.target.value)}>
            <option value="">Choose</option>
            {[...new Set(areas.map((a) => a.mandal))].map((m) => (
              <optgroup key={m} label={`${m} mandal`}>
                {areas.filter((a) => a.mandal === m).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field label="Shop phone, for customers">
          <input className={inputCls} inputMode="numeric" value={f.phone} onChange={(e) => set({ phone: digits(e.target.value) })} />
        </Field>
        <Field label="Address" wide>
          <input className={inputCls} maxLength={300} value={f.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        {k.licence && (
          <Field label={LICENCE_NAME[k.licence]} hint={k.licence === "food" ? "14 digits. Customers see it on the shop's page." : "Numbers of Form 20 and Form 21, with a comma between them. Customers see it on the shop's page."}>
            <input className={inputCls} value={f.licence} onChange={(e) => set({ licence: e.target.value })} />
          </Field>
        )}
        <Field label="Name on the licence" hint="Only when it isn't the shop's name.">
          <input className={inputCls} maxLength={120} value={f.legalName} onChange={(e) => set({ legalName: e.target.value })} />
        </Field>
        {f.kind === "medical" && (
          <Field label="Pharmacist" hint="Name and registration number.">
            <input className={inputCls} maxLength={120} value={f.pharmacist} onChange={(e) => set({ pharmacist: e.target.value })} />
          </Field>
        )}
        <Field label="Shop's GST number" hint="Leave blank if the shop has none.">
          <input className={inputCls} value={f.gstin} onChange={(e) => set({ gstin: e.target.value })} />
        </Field>
        <Field label="Opens at">
          <select className={inputCls} value={f.openHour} onChange={(e) => set({ openHour: Number(e.target.value) })}>
            {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </Field>
        <Field label="Closes at" hint="Same as opening: open all day.">
          <select className={inputCls} value={f.closeHour} onChange={(e) => set({ closeHour: Number(e.target.value) })}>
            {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select>
        </Field>
        <Field label="Minutes to get an order ready">
          <input className={inputCls} type="number" min={0} max={180} value={f.prepMinutes} onChange={(e) => set({ prepMinutes: e.target.value })} />
        </Field>
        <Field label="Map location" hint="Two numbers from Google Maps, so riders find the door. Blank: the middle of the town.">
          <input className={inputCls} placeholder="16.3712, 80.8461" value={f.map} onChange={(e) => set({ map: e.target.value })} />
        </Field>
      </div>
      <div>
        <p className="mb-2 text-sm font-bold">Delivers to</p>
        <AreaPicker areas={areas} value={f.areaIds} onChange={(areaIds) => set({ areaIds })} shared />
      </div>
    </div>
  );
}

function AddShop({ areas, onAdded, onCancel }: { areas: Area[]; onAdded: (s: AdminShop, password: string) => void; onCancel: () => void }) {
  const [f, setF] = useState(blank);
  const [o, setO] = useState({ name: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = toBody(f);
    if (typeof body === "string") return setError(body);
    setBusy(true);
    const r = await apiFetch<{ store: AdminShop; password: string }>("/api/admin/stores", {
      body: { ...body, owner: { name: o.name, phone: o.phone, ...(o.password ? { password: o.password } : {}) } },
    });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onAdded(r.data.store, r.data.password);
  };
  return (
    <Card title="Add a shop">
      <form onSubmit={submit} className="space-y-4">
        <DetailsForm f={f} set={(change) => setF((old) => ({ ...old, ...change }))} areas={areas} />
        <div>
          <p className="mb-2 text-sm font-bold">Owner&apos;s login for the Partner app</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Owner name"><input className={inputCls} required value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} /></Field>
            <Field label="Owner mobile"><input className={inputCls} required inputMode="numeric" value={o.phone} onChange={(e) => setO({ ...o, phone: digits(e.target.value) })} /></Field>
            <Field label="First password" hint="Blank: we make one up."><input className={inputCls} autoComplete="off" value={o.password} onChange={(e) => setO({ ...o, password: e.target.value })} /></Field>
          </div>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary} disabled={busy}>{busy ? "Adding…" : "Add shop"}</button>
          <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

// ---------- One shop ----------

function ShopCard({ s, areas, reload, onNotice }: { s: AdminShop; areas: Area[]; reload: () => Promise<void>; onNotice: (t: string) => void }) {
  const [view, setView] = useState<"edit" | "items" | null>(null);
  const [f, setF] = useState<Details>(() => detailsOf(s));
  const [ownerPhone, setOwnerPhone] = useState(s.owner.phone);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const k = kindInfo(s.kind)!;
  const names = areas.filter((a) => s.areaIds.includes(a.id)).map((a) => a.name);
  const live = !s.problems.length;

  const patch = async (body: Record<string, unknown>, done: string) => {
    const r = await apiFetch(`/api/admin/stores/${s.id}`, { method: "PATCH", body });
    setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: r.error });
    if (r.ok) await reload();
    return r.ok;
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body = toBody(f);
    if (typeof body === "string") return setMsg({ ok: false, text: body });
    if (await patch({ ...body, ...(ownerPhone !== s.owner.phone ? { owner: { phone: ownerPhone } } : {}) }, "Saved.")) setView(null);
  };
  const check = async () => {
    const what = k.licence === "drug" ? "the drug licence, the name on it and the pharmacist" : "the FSSAI number and the name on it";
    if (window.confirm(`Have you checked ${what} for ${s.name}? Customers can order from the shop after this.`)) await patch({ checked: true }, "Licence marked as checked.");
  };
  const reset = async () => {
    if (!window.confirm(`Reset ${s.owner.name}'s password? Their phone will be signed out.`)) return;
    const r = await apiFetch<{ password: string }>(`/api/admin/stores/${s.id}/reset-login`, { body: {} });
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg(null);
    onNotice(`New password for ${s.name}: ${r.data.password} (phone ${s.owner.phone}). Tell the owner; they pick their own at next login.`);
    await reload();
  };

  return (
    <Card
      title={`${k.icon} ${s.name} · ${s.id}`}
      action={
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${!s.active ? "bg-red-50 text-red-700" : !live || s.closed ? "bg-kart-warn/15 text-[#8a5a00]" : "bg-kart-green text-white"}`}>
          {!s.active ? "Turned off" : !live ? "Hidden from customers" : s.closed ? "Closed by owner" : "On sale"}
        </span>
      }
    >
      {s.active && !live && (
        <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <b>To do before customers see it:</b>
          <ul className="mt-1 list-disc pl-5">{s.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Line label="Type">{k.name}</Line>
        <Line label="Items">{s.itemCount}</Line>
        <Line label="Owner">{s.owner.name}, {s.owner.phone}</Line>
        <Line label="Password">{s.owner.mustChangePassword ? "first-time password, not changed yet" : "set by the owner"}</Line>
        <Line label="Hours">{s.openHour === s.closeHour ? "open all day" : `${hourLabel(s.openHour)} to ${hourLabel(s.closeHour)}`}</Line>
        <Line label="Phone">{s.phone || "–"}</Line>
        {k.licence && <Line label={LICENCE_NAME[k.licence]}>{s.licence || "–"}{s.licence && (s.checked ? " ✓ checked" : " (not checked)")}</Line>}
        {s.kind === "medical" && <Line label="Pharmacist">{s.pharmacist || "–"}</Line>}
        <Line label="Address" wide>{s.address || "–"}</Line>
        <Line label="Delivers to" wide>{names.join(", ") || "no areas yet"}</Line>
      </dl>

      {k.licence && s.licence && !s.checked && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-kart-offwhite p-3 text-sm">
          <span className="min-w-60 flex-1">
            {k.licence === "food" ? (
              <>Look the number up on <a href="https://foscos.fssai.gov.in" target="_blank" rel="noopener noreferrer" className="font-bold text-kart-green underline">the FSSAI site</a> and compare the name and address.</>
            ) : (
              <>Ask for a photo of the Form 20 and Form 21 licences and the pharmacist&apos;s certificate, and compare the names and numbers.</>
            )}
          </span>
          <button type="button" className={btnPrimary} onClick={check}>I checked it</button>
        </div>
      )}

      {view === "edit" && (
        <form onSubmit={save} className="mt-4 space-y-4 border-t border-kart-line pt-4">
          <DetailsForm f={f} set={(change) => setF((old) => ({ ...old, ...change }))} areas={areas} />
          <Field label="Owner mobile (login)">
            <input className={`${inputCls} max-w-60`} inputMode="numeric" value={ownerPhone} onChange={(e) => setOwnerPhone(digits(e.target.value))} />
          </Field>
          <p className="text-xs text-kart-muted">A new licence, licence name or pharmacist hides the shop until you check it again.</p>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>Save</button>
            <button type="button" className={btnGhost} onClick={() => setView(null)}>Cancel</button>
          </div>
        </form>
      )}
      {view === "edit" && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <PhotoField shopId={s.id} label="Logo" photo={s.logo} icon={k.icon} onPick={(logo) => patch({ logo }, logo ? "Logo saved." : "Logo removed.")} />
          <PhotoField shopId={s.id} label="Photo of the shop" photo={s.photo} icon="🏪" onPick={(photo) => patch({ photo }, photo ? "Photo saved." : "Photo removed.")} />
        </div>
      )}
      {view === "items" && <ShopItemsAdmin shop={s} onChanged={reload} />}

      {msg && <p role="status" className={`mt-3 text-sm font-semibold ${msg.ok ? "text-kart-green-deep" : "text-red-700"}`}>{msg.text}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={view === "items" ? btnGhost : btnPrimary} aria-expanded={view === "items"} onClick={() => setView(view === "items" ? null : "items")}>
          {view === "items" ? "Close items" : "Items and prices"}
        </button>
        {view !== "edit" && (
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              setF(detailsOf(s));
              setOwnerPhone(s.owner.phone);
              setMsg(null);
              setView("edit");
            }}
          >
            Edit shop
          </button>
        )}
        <button type="button" className={btnGhost} onClick={reset}>Reset password</button>
        <button
          type="button"
          className={btnGhost}
          onClick={() => {
            if (!s.active || window.confirm(`Turn off ${s.name}? Customers won't see it and the owner is signed out.`)) void patch({ active: !s.active }, s.active ? "Turned off. Customers don't see it any more." : "Turned on.");
          }}
        >
          {s.active ? "Turn off shop" : "Turn on shop"}
        </button>
      </div>
    </Card>
  );
}

function Line({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="inline text-kart-muted">{label}: </dt>
      <dd className="inline font-semibold">{children}</dd>
    </div>
  );
}
