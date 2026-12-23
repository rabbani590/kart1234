"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AddressForm, labelIcon } from "@/components/account/AddressForm";
import { GhostButton, PrimaryButton } from "@/components/account/ui";
import { BigStepper } from "@/components/easy/Stepper";
import { OptionsSheet } from "@/components/shops/OptionsSheet";
import { VegMark } from "@/components/shops/VegMark";
import { Pic } from "@/components/ui/Pic";
import { accountFetch } from "@/lib/account-fetch";
import { onePerGroup, productById, searchProducts } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { addDays, dayText, EVERY_DAY, WEEKDAYS, type RepeatOptions, type RepeatView } from "@/lib/repeats";
import { baseId, hasOptions, pickedItem, type ShopItemView } from "@/lib/shops";
import { defaultAddress, formatAddress, useAccount } from "@/lib/store/account";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";

export type Draft = {
  id?: string; // changing this one
  kind: "daily" | "tiffin";
  shopId?: string;
  items: Record<number, number>;
  weekdays?: number[];
  window?: string;
  from?: string;
  until?: string | null;
  note?: string;
  to?: RepeatView["to"];
};

const MAX = 20;
const pill = (on: boolean) => `rounded-xl border-2 px-3.5 py-2.5 text-[15px] font-bold ${on ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line bg-white hover:border-kart-green/50"}`;

// Starts a daily delivery or a tiffin, or changes one: what, when, where, and what one day costs.
export function DailyForm({ draft, options, onClose, onSaved }: { draft: Draft; options: RepeatOptions; onClose: () => void; onSaved: (r: RepeatView) => void }) {
  const t = useT();
  const unit = useUnit();
  const now = useNow();
  useCatalogVersion();
  const tiffin = draft.kind === "tiffin";
  const user = useUser((s) => s.user);
  const addresses = useAccount((s) => s.addresses);

  const [shopId, setShopId] = useState(draft.shopId ?? (options.tiffins.length === 1 ? options.tiffins[0].shop.id : undefined));
  const shop = options.tiffins.find((x) => x.shop.id === shopId);
  const [items, setItems] = useState(draft.items);
  const windows = tiffin ? options.meals.map((m) => m.window) : options.windows;
  const [window_, setWindow] = useState(draft.window ?? windows[0]);
  const meal = options.meals.find((m) => m.window === window_)?.meal;
  const [weekdays, setWeekdays] = useState(draft.weekdays ?? EVERY_DAY);
  const [from, setFrom] = useState(draft.from ?? options.firstDay);
  const [until, setUntil] = useState<string | null>(draft.until !== undefined ? draft.until : tiffin ? addDays(options.firstDay, 29) : null);
  const [note, setNote] = useState(draft.note ?? "");
  const [addressId, setAddressId] = useState<string | null>(null); // null: as it was, or the usual one
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [choosing, setChoosing] = useState<ShopItemView | null>(null);
  const [bill, setBill] = useState<{ key: string; bill?: NonNullable<RepeatView["bill"]>; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const picked = addresses.find((a) => a.id === addressId) ?? (draft.to ? undefined : defaultAddress({ addresses }));
  const ids = Object.keys(items).map(Number);
  const setQty = (id: number, n: number) =>
    setItems((cur) => {
      const next = { ...cur };
      if (n > 0) next[id] = Math.min(n, MAX);
      else delete next[id];
      return next;
    });

  const started = !!draft.id && from < options.firstDay;
  const body = {
    items,
    window: window_,
    weekdays,
    ...(started ? {} : { from }),
    until,
    note,
    ...(picked ? { address: picked } : {}),
  };
  const ready = ids.length > 0 && weekdays.length > 0 && (!!picked || !!draft.to);
  const key = JSON.stringify({ id: draft.id, items, window: window_, address: picked });

  // What one day costs, from the server.
  useEffect(() => {
    if (!user || !ready) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const r = await accountFetch<{ bill: NonNullable<RepeatView["bill"]> }>("/api/me/repeats/quote", { body: JSON.parse(key) });
      if (!stale) setBill(r.ok ? { key, bill: r.data.bill } : { key, error: r.error });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [key, ready, user]);
  const shown = bill?.key === key ? bill : null;

  const save = async () => {
    if (busy) return;
    if (!user) return useUser.getState().setLoginOpen(true);
    setBusy(true);
    setError("");
    const r = await accountFetch<{ repeat: RepeatView }>(`/api/me/repeats${draft.id ? `/${draft.id}` : ""}`, {
      method: draft.id ? "PATCH" : "POST",
      body: { ...body, ...(shown?.bill ? { expectedTotal: shown.bill.total } : {}) },
    });
    setBusy(false);
    if (r.ok) return onSaved(r.data.repeat);
    setError(r.error);
    if (r.code === "price_changed") setBill(null);
  };

  const nameOf = (id: number) => (tiffin ? shop?.items.map((p) => (p.id === baseId(id) ? pickedItem(p, id) : undefined)).find(Boolean) : productById(id)) ?? options.daily.find((p) => p.id === id);
  const usual = options.daily.filter((p) => !items[p.id]).slice(0, 8);
  const found = q.trim().length > 1 ? onePerGroup(searchProducts(q)).slice(0, 6) : [];
  const dishes = shop?.items.filter((p) => meal && p.tiffin?.includes(meal)) ?? [];

  const line = (id: number) => {
    const p = nameOf(id);
    return (
      <li key={id} className="flex items-center gap-3 p-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-3xl">{p?.icon ?? "🛒"}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug font-semibold">{p ? t(p.name) : t("This item is not sold any more")}</p>
          {p && <p className="text-sm text-kart-muted">{unit(p.unit)} · {rupee(p.price)}</p>}
        </div>
        <BigStepper qty={items[id]} max={MAX} onChange={(n) => setQty(id, n)} />
      </li>
    );
  };

  return (
    <div className="mx-auto mt-5 mb-24 max-w-3xl">
      <button type="button" onClick={onClose} className="mb-2 rounded-lg py-2 text-[15px] font-semibold text-kart-green-dark hover:underline">‹ {t("Back")}</button>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{tiffin ? "🍱" : "🥛"} {t(draft.id ? "Change your daily delivery" : tiffin ? "Monthly tiffin" : "Morning delivery")}</h1>
      {draft.id && <p className="mt-1 text-[15px] text-kart-muted">{t("Changes count from {day}.", { day: dayText(options.firstDay, now, t) })}</p>}

      {tiffin && !draft.id && (
        <Step title={t("Which restaurant?")}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {options.tiffins.map(({ shop: s, items: list }) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={shopId === s.id}
                onClick={() => {
                  if (shopId !== s.id) setItems({});
                  setShopId(s.id);
                }}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left ${shopId === s.id ? "border-kart-green bg-kart-mint" : "border-kart-line bg-white"}`}
              >
                <Pic photo={s.logo} icon={s.icon} className="size-12 rounded-xl bg-white text-3xl" />
                <span className="min-w-0">
                  <b className="block leading-tight">{s.name}</b>
                  <span className="text-sm text-kart-muted">{list.slice(0, 3).map((p) => t(p.name)).join(", ")}</span>
                </span>
              </button>
            ))}
          </div>
        </Step>
      )}

      <Step title={t(tiffin ? "Lunch or dinner?" : "What time?")}>
        <div className="flex flex-wrap gap-2">
          {windows.map((w) => {
            const m = options.meals.find((x) => x.window === w);
            const none = m && shop && !shop.items.some((p) => p.tiffin?.includes(m.meal));
            return (
              <button
                key={w}
                type="button"
                disabled={none}
                aria-pressed={w === window_}
                onClick={() => {
                  if (tiffin && w !== window_) setItems((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => shop?.items.find((p) => p.id === baseId(Number(id)))?.tiffin?.includes(m!.meal))));
                  setWindow(w);
                }}
                className={`${pill(w === window_)} disabled:opacity-40`}
              >
                {m ? `${t(m.meal === "lunch" ? "Lunch" : "Dinner")}, ${w}` : w}
              </button>
            );
          })}
        </div>
      </Step>

      {(!tiffin || shop) && (
        <Step title={t(tiffin ? "Which dishes, each day?" : "What should come, each day?")}>
          {ids.length > 0 && <ul className="divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">{ids.map(line)}</ul>}
          {tiffin ? (
            <ul className="mt-2 divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">
              {dishes.filter((p) => hasOptions(p) || !items[p.id]).map((p) => (
                <li key={p.id} className="flex items-center gap-3 p-3">
                  <Pic photo={p.photo} icon={p.icon} className="size-14 rounded-xl bg-kart-offwhite text-3xl" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-1.5 text-[15px] leading-snug font-semibold">{p.veg !== undefined && <VegMark veg={p.veg} />}{t(p.name)}</span>
                    <span className="text-sm text-kart-muted">{unit(p.unit)} · {rupee(p.price)}</span>
                  </span>
                  <AddButton label={t("Add")} name={t(p.name)} onClick={() => (hasOptions(p) ? setChoosing(p) : setQty(p.id, 1))} />
                </li>
              ))}
              {!dishes.length && <li className="p-4 text-[15px] text-kart-muted">{t("This restaurant has no dishes for this time. Pick the other one.")}</li>}
            </ul>
          ) : (
            <>
              {usual.length > 0 && (
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {usual.map((p) => (
                    <button key={p.id} type="button" onClick={() => setQty(p.id, 1)} className="grid justify-items-center gap-0.5 rounded-2xl border border-kart-line bg-white p-3 text-center hover:border-kart-green">
                      <span className="text-3xl" aria-hidden>{p.icon}</span>
                      <span className="text-sm leading-tight font-semibold">{t(p.name)}</span>
                      <span className="text-[13px] text-kart-muted">{unit(p.unit)} · {rupee(p.price)}</span>
                      <span className="text-sm font-bold text-kart-green">+ {t("Add")}</span>
                    </button>
                  ))}
                </div>
              )}
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("Search for another item")}
                aria-label={t("Search for another item")}
                className="mt-3 w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3 text-base outline-none focus:border-kart-green"
              />
              {found.length > 0 && (
                <ul className="mt-2 divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">
                  {found.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 p-2.5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-kart-offwhite text-2xl">{p.icon}</span>
                      <span className="min-w-0 flex-1 text-[15px]">{t(p.name)} <span className="text-kart-muted">· {unit(p.unit)} · {rupee(p.price)}</span></span>
                      <AddButton
                        label={t("Add")}
                        name={t(p.name)}
                        onClick={() => {
                          setQty(p.id, (items[p.id] ?? 0) + 1);
                          setQ("");
                        }}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Step>
      )}

      <Step title={t("On which days?")}>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} type="button" aria-pressed={weekdays.includes(d)} onClick={() => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()))} className={pill(weekdays.includes(d))}>
              {t(WEEKDAYS[d])}
            </button>
          ))}
        </div>
      </Step>

      <Step title={t("From when, and how long?")}>
        {!started && (
          <label className="flex flex-wrap items-center gap-3 text-[15px] font-semibold">
            {t("First day")}
            <input
              type="date"
              value={from}
              min={options.firstDay}
              max={addDays(options.firstDay, 60)}
              onChange={(e) => {
                const v = e.target.value || options.firstDay;
                if (until) setUntil(addDays(v, Math.max(0, Math.round((Date.parse(until) - Date.parse(from)) / 86_400_000)))); // still as long
                setFrom(v);
              }}
              className="h-11 rounded-xl border border-kart-line px-3"
            />
            <span className="font-normal text-kart-muted">{dayText(from, now, t)}</span>
          </label>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {([["Until I stop it", null], ["1 week", addDays(started ? options.firstDay : from, 6)], ["1 month", addDays(started ? options.firstDay : from, 29)]] as const).map(([label, date]) => (
            <button key={label} type="button" aria-pressed={until === date} onClick={() => setUntil(date)} className={pill(until === date)}>{t(label)}</button>
          ))}
        </div>
        {until && <p className="mt-2 text-[15px] text-kart-muted">{t("Last day: {day}", { day: dayText(until, 0, t) })}</p>}
      </Step>

      <Step title={t("Where to?")}>
        {adding || (!addresses.length && !draft.to) ? (
          <AddressForm onDone={() => setAdding(false)} onSaved={setAddressId} />
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {draft.to && (
              <Place on={!picked} onClick={() => setAddressId(null)} title={draft.to.name} text={draft.to.text} />
            )}
            {addresses.map((a) => <Place key={a.id} on={picked?.id === a.id} onClick={() => setAddressId(a.id)} title={`${labelIcon(a.label)} ${t(a.label)} · ${a.name}`} text={formatAddress(a)} />)}
            <button type="button" onClick={() => setAdding(true)} className="min-h-16 rounded-2xl border-[1.5px] border-dashed border-kart-green/60 p-3 text-sm font-bold text-kart-green hover:bg-kart-mint">+ {t("Add new address")}</button>
          </div>
        )}
        <input
          value={note}
          maxLength={120}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("Note for the rider, like: leave it at the gate")}
          aria-label={t("Note for the rider, like: leave it at the gate")}
          className="mt-3 w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3 text-base outline-none focus:border-kart-green"
        />
      </Step>

      <div className="mt-6 rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
        {shown?.bill && (
          <dl className="mb-3 grid gap-1 text-[15px]">
            <Row label={t("Items")} amount={shown.bill.subtotal} />
            <Row label={t("Delivery")} amount={shown.bill.delivery} free={t("FREE")} />
            {shown.bill.fees.map((f) => <Row key={f.label} label={t(f.label)} amount={f.amount} />)}
            <div className="flex justify-between border-t border-kart-line pt-2 text-lg font-extrabold"><dt>{t("Each day, paid at the door")}</dt><dd>{rupee(shown.bill.total)}</dd></div>
          </dl>
        )}
        {(shown?.error || error) && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-[15px] font-semibold text-red-700">{t(shown?.error ?? error)}</p>}
        <p className="text-sm text-kart-muted">{t("You pay nothing now. If a price changes, we tell you the evening before and you can cancel that day. If something is sold out, you pay only for what comes.")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PrimaryButton type="button" disabled={busy || !ready || !!shown?.error || adding} onClick={() => void save()} className="flex-auto text-lg sm:flex-none">
            {t(!user ? "Log in to start" : draft.id ? "Save changes" : "Start it")}
          </PrimaryButton>
          <GhostButton type="button" onClick={onClose}>{t("Cancel")}</GhostButton>
        </div>
        {!ids.length && <p className="mt-2 text-sm font-semibold text-amber-800">{t("Pick at least one item.")}</p>}
        {!weekdays.length && <p className="mt-2 text-sm font-semibold text-amber-800">{t("Pick at least one day of the week.")}</p>}
      </div>
      {choosing && <OptionsSheet item={choosing} onClose={() => setChoosing(null)} onPick={(id, qty) => setQty(id, (items[id] ?? 0) + qty)} />}
    </div>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2.5 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function AddButton({ label, name, onClick }: { label: string; name: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={`${label} ${name}`} className="rounded-xl bg-kart-green px-4 py-2.5 font-bold text-white hover:bg-kart-green-dark">{label}</button>;
}

function Place({ on, title, text, onClick }: { on: boolean; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-2xl border-2 p-3 text-left ${on ? "border-kart-green bg-kart-mint" : "border-kart-line bg-white"}`}>
      <b className="block text-sm">{title}</b>
      <span className="text-[13px] text-kart-muted">{text}</span>
    </button>
  );
}

function Row({ label, amount, free }: { label: string; amount: number; free?: string }) {
  return <div className="flex justify-between"><dt>{label}</dt><dd>{!amount && free ? free : rupee(amount)}</dd></div>;
}
