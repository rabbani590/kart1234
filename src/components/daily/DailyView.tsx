"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { GhostButton, PrimaryButton } from "@/components/account/ui";
import { DailyForm, type Draft } from "@/components/daily/DailyForm";
import { Pic } from "@/components/ui/Pic";
import { accountFetch } from "@/lib/account-fetch";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { DAY_STATES, dayText, WEEKDAYS, weekday, weekdaysText, type DayView, type RepeatOptions, type RepeatView } from "@/lib/repeats";
import { useLocation } from "@/lib/store/location";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";

/** "12:1,30:2" -> { 12: 1, 30: 2 } */
function readItems(q: string | null) {
  const items: Record<number, number> = {};
  for (const part of (q ?? "").split(",")) {
    const [id, qty] = part.split(":").map(Number);
    if (Number.isInteger(id) && id > 0) items[id] = Number.isInteger(qty) && qty > 0 && qty <= 20 ? qty : 1;
  }
  return items;
}

// /daily: milk and eggs every morning, or a tiffin every day.
// /daily?items=12:1,30:2 opens a new one with these products, /daily?shop=ST03 one with this restaurant.
export function DailyView() {
  const t = useT();
  const params = useSearchParams();
  const phone = useUser((s) => s.user?.phone);
  const areaId = useLocation((s) => s.area.id);
  const [options, setOptions] = useState<RepeatOptions | null>(null);
  const [mine, setMine] = useState<{ phone: string; list: RepeatView[] } | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(() => {
    const items = readItems(params.get("items"));
    const shopId = params.get("shop");
    return shopId ? { kind: "tiffin", shopId, items: {} } : Object.keys(items).length ? { kind: "daily", items } : null;
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let stale = false;
    void apiFetch<RepeatOptions>(`/api/repeats/options?areaId=${areaId}`).then((r) => {
      if (stale) return;
      if (r.ok) setOptions(r.data);
      else setError(r.error);
    });
    return () => {
      stale = true;
    };
  }, [areaId]);

  const load = useCallback(async () => {
    if (!phone) return;
    const r = await accountFetch<{ repeats: RepeatView[] }>("/api/me/repeats");
    if (r.ok) setMine({ phone, list: r.data.repeats });
    else setError(r.error);
  }, [phone]);
  useEffect(() => {
    void (async () => load())();
  }, [load]);

  const list = phone && mine?.phone === phone ? mine.list : [];
  const put = (r: RepeatView) => setMine((m) => m && { ...m, list: m.list.some((x) => x.id === r.id) ? m.list.map((x) => (x.id === r.id ? r : x)) : [r, ...m.list] });
  const open = (d: Draft) => {
    setSaved(false);
    setDraft(d);
    window.scrollTo({ top: 0 });
  };

  if (draft && options) {
    return (
      <DailyForm
        key={draft.id ?? draft.kind}
        draft={draft}
        options={options}
        onClose={() => setDraft(null)}
        onSaved={(r) => {
          if (mine) put(r);
          else if (phone) setMine({ phone, list: [r] });
          setSaved(true);
          setDraft(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  return (
    <div className="mx-auto mt-5 mb-24 max-w-3xl">
      <div className="rounded-3xl bg-gradient-to-br from-sky-100 to-kart-mint p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🥛 {t("Daily deliveries")}</h1>
        <p className="mt-1 text-[15px] text-kart-ink/80">{t("Choose once, and it comes by itself every day.")}</p>
        <ul className="mt-3 grid gap-1.5 text-[15px]">
          <li>💵 {t("Pay each day at the door. Nothing is paid in advance.")}</li>
          <li>⏸️ {t("Skip or pause any day until 8 PM the evening before. You pay nothing for it.")}</li>
          <li>🔔 {t("Every evening we tell you what comes tomorrow and what it costs.")}</li>
        </ul>
      </div>

      {saved && <p role="status" className="mt-4 rounded-2xl bg-kart-mint p-4 font-bold text-kart-green-dark">✓ {t("Saved. The coming days are below.")}</p>}
      {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">{t(error)}</p>}

      {list.map((r) => <PlanCard key={r.id} r={r} onChange={put} onGone={() => setMine((m) => m && { ...m, list: m.list.filter((x) => x.id !== r.id) })} onEdit={() => open(draftOf(r))} />)}

      <h2 className="mt-7 mb-3 text-lg font-bold">{t(list.length ? "Start another one" : "What would you like every day?")}</h2>
      {options ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <StartCard icon="🥚" title={t("Morning delivery")} text={t("Milk, eggs, bananas, sprouts and more, from 6 AM.")} onClick={() => open({ kind: "daily", items: {} })} />
          {options.tiffins.length > 0 ? (
            <StartCard icon="🍱" title={t("Monthly tiffin")} text={t("Lunch or dinner every day from a restaurant near you.")} onClick={() => open({ kind: "tiffin", items: {} })} />
          ) : (
            <div className="rounded-3xl bg-kart-offwhite p-5">
              <span className="text-4xl grayscale" aria-hidden>🍱</span>
              <b className="mt-2 block text-lg">{t("Monthly tiffin")}</b>
              <span className="text-[15px] text-kart-muted">{t("No restaurant in your area offers a daily tiffin yet. Coming soon.")}</span>
            </div>
          )}
        </div>
      ) : (
        !error && <div className="h-40 animate-pulse rounded-3xl bg-kart-offwhite" aria-busy="true" />
      )}
      {!phone && (
        <button type="button" onClick={() => useUser.getState().setLoginOpen(true)} className="mt-4 text-[15px] font-bold text-kart-green hover:underline">
          {t("Log in to see your daily deliveries")}
        </button>
      )}
    </div>
  );
}

const draftOf = (r: RepeatView): Draft => ({
  id: r.id,
  kind: r.kind,
  shopId: r.shop?.id,
  items: Object.fromEntries(r.lines.map((l) => [l.productId, l.qty])),
  weekdays: r.weekdays,
  window: r.window,
  from: r.from,
  until: r.until,
  note: r.note,
  to: r.to,
});

function StartCard({ icon, title, text, onClick }: { icon: string; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-3xl border-2 border-kart-green/40 bg-white p-5 text-left hover:border-kart-green active:bg-kart-mint">
      <span className="text-4xl" aria-hidden>{icon}</span>
      <b className="mt-2 block text-lg">{title}</b>
      <span className="text-[15px] text-kart-muted">{text}</span>
    </button>
  );
}

function PlanCard({ r, onChange, onGone, onEdit }: { r: RepeatView; onChange: (r: RepeatView) => void; onGone: () => void; onEdit: () => void }) {
  const t = useT();
  const unit = useUnit();
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState<"pause" | "stop" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const day = r.days.find((d) => d.date === picked) ?? null;

  const send = async (path: string, method: string, body?: unknown) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await accountFetch<{ repeat?: RepeatView }>(`/api/me/repeats/${r.id}${path}`, { method, body });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setAsk(null);
    if (res.data.repeat) onChange(res.data.repeat);
    else onGone();
  };
  const small = "rounded-xl border border-kart-line px-3.5 py-2.5 text-sm font-semibold hover:bg-kart-mint disabled:opacity-50";

  return (
    <section className="mt-4 rounded-3xl border border-kart-line bg-white p-4 shadow-kart sm:p-5">
      <div className="flex items-start gap-3">
        <span className="text-3xl" aria-hidden>{r.kind === "tiffin" ? "🍱" : "🥛"}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-tight font-extrabold">{r.shop ? t("Tiffin from {shop}", { shop: r.shop.name }) : t(r.window.endsWith("AM") ? "Morning delivery" : "Daily delivery")}</h2>
          <p className="text-[15px] text-kart-muted">
            {weekdaysText(r.weekdays, t)}, {r.window}
            {r.until && ` · ${t("until {day}", { day: dayText(r.until, 0, t) })}`}
          </p>
        </div>
        {r.bill && (
          <p className="text-right">
            <b className="block text-lg">{rupee(r.bill.total)}</b>
            <span className="text-xs text-kart-muted">{t("each day")}</span>
          </p>
        )}
      </div>

      <ul className="mt-3 grid gap-1.5">
        {r.lines.map((l) => (
          <li key={l.productId} className="flex items-center gap-2.5 text-[15px]">
            <Pic photo={l.photo ?? ""} icon={l.icon} className="size-9 rounded-lg bg-kart-offwhite text-xl" />
            <span className="min-w-0 flex-1">{l.qty} × {t(l.name)} <span className="text-kart-muted">{unit(l.unit)}</span></span>
            <span>{rupee(l.price * l.qty)}</span>
          </li>
        ))}
      </ul>
      {r.bill && r.bill.total > r.bill.subtotal && <p className="mt-1.5 text-[13px] text-kart-muted">{t("With {amount} for delivery and platform fee each day", { amount: rupee(r.bill.total - r.bill.subtotal) })}</p>}
      <p className="mt-1.5 text-[13px] text-kart-muted">📍 {r.to.name} · {r.to.text}</p>

      {r.problem && !r.ended && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{t(r.problem)} {t("Please change it, or it won't come.")}</p>}
      {r.pause && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 p-3 text-[15px]">
          <span className="min-w-0 flex-1 basis-52">
            <b className="block">⏸️ {r.pause.until ? t("Paused until {day}", { day: dayText(r.pause.until, now, t) }) : t("Paused")}</b>
            {r.pause.why && <span className="text-sm">{t(r.pause.why)}</span>}
          </span>
          <PrimaryButton type="button" disabled={busy} onClick={() => void send("", "PATCH", { pause: null })}>{t("Start again")}</PrimaryButton>
        </div>
      )}
      {r.ended && <p className="mt-3 rounded-xl bg-kart-offwhite p-3 text-[15px] font-semibold">{t("This has ended.")}</p>}

      {r.days.length > 0 && (
        <>
          <h3 className="mt-4 mb-2 font-bold">{t("Coming days")} <span className="text-sm font-medium text-kart-muted">{t("Tap a day to skip it")}</span></h3>
          <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
            {r.days.map((d) => {
              const s = DAY_STATES[d.state];
              const on = d.state === "planned" || d.state === "ordered" || d.state === "delivered";
              return (
                <li key={d.date} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={picked === d.date}
                    aria-label={`${dayText(d.date, now, t)}: ${t(s.label)}`}
                    onClick={() => setPicked(picked === d.date ? null : d.date)}
                    className={`grid w-[72px] justify-items-center rounded-2xl border-2 px-1 py-2 text-center ${picked === d.date ? "border-kart-green-dark" : "border-transparent"} ${on ? "bg-kart-mint" : "bg-kart-offwhite text-kart-muted"}`}
                  >
                    <span className="text-[13px] font-semibold">{t(WEEKDAYS[weekday(d.date)])}</span>
                    <span className="text-xl leading-tight font-extrabold">{Number(d.date.slice(8))}</span>
                    <span className="text-[11px] leading-tight font-semibold">{t(s.label)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {day && <DayPanel d={day} busy={busy} onSkip={(skip) => void send(`/days/${day.date}`, "PUT", { skip })} />}
        </>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{t(error)}</p>}

      {ask ? (
        <div className="mt-4 rounded-2xl bg-kart-offwhite p-4">
          <b className="block">{t(ask === "stop" ? "Stop this for good?" : "Pause this?")}</b>
          <p className="mt-0.5 text-sm text-kart-muted">
            {t(ask === "stop" ? "No more orders are made. An order already made for tomorrow still comes; cancel it by tapping that day first." : "No orders are made and you pay nothing until you start it again.")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void (ask === "stop" ? send("", "DELETE") : send("", "PATCH", { pause: {} }))}
              className={`rounded-xl px-4 py-2.5 font-bold text-white disabled:opacity-50 ${ask === "stop" ? "bg-red-600 hover:bg-red-700" : "bg-kart-green hover:bg-kart-green-dark"}`}
            >
              {t(ask === "stop" ? "Yes, stop" : "Yes, pause")}
            </button>
            <GhostButton type="button" onClick={() => setAsk(null)}>{t("No, keep it")}</GhostButton>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className={small} onClick={onEdit}>✏️ {t("Change")}</button>
          {!r.pause && !r.ended && <button type="button" className={small} onClick={() => setAsk("pause")}>⏸️ {t("Pause")}</button>}
          <button type="button" className={`${small} text-red-600`} onClick={() => setAsk("stop")}>{t("Stop")}</button>
        </div>
      )}

      {(r.month.delivered > 0 || r.past.length > 0) && (
        <details className="mt-4 border-t border-kart-line pt-3">
          <summary className="cursor-pointer text-[15px] font-semibold">{t("This month: {n} delivered, {amount} paid", { n: r.month.delivered, amount: rupee(r.month.paid) })}</summary>
          <ul className="mt-2 grid gap-1 text-sm">
            {r.past.map((d) => (
              <li key={d.date} className="flex justify-between gap-3">
                <span>{dayText(d.date, 0, t)}</span>
                <span className="text-right text-kart-muted">
                  {t(DAY_STATES[d.state].label)}
                  {d.state === "delivered" && d.total !== undefined && ` · ${rupee(d.total)}`}
                  {d.why && <span className="block text-xs">{t(d.why)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function DayPanel({ d, busy, onSkip }: { d: DayView; busy: boolean; onSkip: (skip: boolean) => void }) {
  const t = useT();
  const now = useNow();
  const text = {
    planned: "The order for this day is made the evening before.",
    ordered: "The order is made. You can cancel it until the store starts on it.",
    delivered: "Delivered.",
    skipped: "Nothing comes on this day and you pay nothing.",
    missed: "Nothing comes on this day and you pay nothing.",
    cancelled: "Nothing comes on this day and you pay nothing.",
    paused: "Nothing comes on this day and you pay nothing.",
    off: "The store doesn't deliver on this day. You pay nothing.",
  }[d.state];
  return (
    <div className="mt-2 rounded-2xl bg-kart-offwhite p-3.5">
      <b className="block">{dayText(d.date, now, t)} · {t(DAY_STATES[d.state].label)}{d.state === "ordered" && d.total !== undefined && ` · ${rupee(d.total)}`}</b>
      <p className="text-sm text-kart-muted">{d.why ? `${t(d.why)} ` : ""}{t(text)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {d.can === "skip" && <PrimaryButton type="button" disabled={busy} onClick={() => onSkip(true)}>{t(d.state === "ordered" ? "Cancel this day" : "Skip this day")}</PrimaryButton>}
        {d.can === "undo" && <PrimaryButton type="button" disabled={busy} onClick={() => onSkip(false)}>{t("Bring it on this day")}</PrimaryButton>}
        {d.orderId && <Link href={`/account/orders/${d.orderId}`} className="px-3 py-2 text-sm font-bold text-kart-green hover:underline">{t("See the order")}</Link>}
      </div>
    </div>
  );
}
