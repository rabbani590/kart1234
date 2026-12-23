"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Field, Loading, PrimaryButton } from "@/components/account/ui";
import { AddressSection } from "@/components/checkout/AddressSection";
import { accountFetch } from "@/lib/account-fetch";
import type { ApiResult } from "@/lib/backend";
import { areaForAddress, notServedText } from "@/lib/data/serviceability";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { LUNCH_MINUTES, type Lunch, type LunchPick } from "@/lib/lunch";
import { defaultAddress, formatAddress, hydrateAccount, useAccount } from "@/lib/store/account";
import { useCheckout } from "@/lib/store/checkout";
import { useLocation } from "@/lib/store/location";
import { chooseFor, useLunch } from "@/lib/store/lunch";
import { loadShop, useShops } from "@/lib/store/shops";
import { useOrders } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import type { Order } from "@/lib/orders";
import { clockIST } from "@/lib/together";

const box = "rounded-3xl border border-kart-line bg-white p-5";
const plain = "min-h-11 rounded-xl border-[1.5px] border-kart-line bg-white px-4 text-sm font-bold hover:border-kart-green disabled:opacity-60";
const REFRESH_MS = 10_000;

/** /lunch: ?code= one lunch, ?shop= starting one there, nothing: mine, and how it works. */
export function LunchView() {
  const q = useSearchParams();
  const code = (q.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const shop = (q.get("shop") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const phone = useUser((s) => s.user?.phone);
  if (code) return <OneLunch key={`${code}|${phone}`} code={code} />;
  if (shop) return <StartLunch shopId={shop} />;
  return <MyLunches key={phone} />;
}

function Steps() {
  const t = useT();
  return (
    <ol className="mt-3 grid gap-2 text-[15px]">
      {["Pick a restaurant and share the link with your office.", "Everyone chooses their own dish on their own phone.", "You place one order and pay at the door. The app shows each person's part."].map((s, i) => (
        <li key={s} className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-kart-mint text-xs font-extrabold text-kart-green-dark">{i + 1}</span>
          {t(s)}
        </li>
      ))}
    </ol>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">{children}</p>;
}

function MyLunches() {
  const t = useT();
  const user = useUser((s) => s.user);
  const [list, setList] = useState<Lunch[]>([]);
  useEffect(() => {
    if (user) void accountFetch<{ lunches: Lunch[] }>("/api/lunch").then((r) => r.ok && setList(r.data.lunches));
  }, [user]);
  return (
    <div className="grid gap-4">
      {list.map((l) => (
        <Link key={l.code} href={`/lunch?code=${l.code}`} className={`${box} flex items-center gap-3 hover:border-kart-green`}>
          <span className="text-3xl" aria-hidden>🍱</span>
          <span className="min-w-0 flex-1">
            <b className="block truncate">{l.shop.name}</b>
            <span className="text-sm text-kart-muted"><StatusText l={l} /></span>
          </span>
          <span aria-hidden className="text-xl text-kart-green">›</span>
        </Link>
      ))}
      <div className={box}>
        <p className="text-lg font-extrabold">{t("Share a link. Everyone picks their own dish, in one order.")}</p>
        <Steps />
        <Link href="/shops" className="mt-4 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">{t("Choose a restaurant")}</Link>
      </div>
    </div>
  );
}

function StartLunch({ shopId }: { shopId: string }) {
  const t = useT();
  const router = useRouter();
  const area = useLocation((s) => s.area);
  const user = useUser((s) => s.user);
  const shop = useShops((s) => s.pages[shopId]?.shop);
  const [minutes, setMinutes] = useState<number>(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => void loadShop(shopId, area.id), [shopId, area.id]);
  async function start() {
    if (!user) return useUser.getState().setLoginOpen(true);
    setBusy(true);
    const r = await accountFetch<{ lunch: Lunch }>("/api/lunch", { body: { shopId, areaId: area.id, minutes } });
    if (r.ok) return router.replace(`/lunch?code=${r.data.lunch.code}`);
    setBusy(false);
    setError(r.error);
  }
  return (
    <div className={box}>
      {shop && <p className="text-xl font-extrabold">{shop.icon} {shop.name}</p>}
      <Steps />
      <fieldset className="mt-5">
        <legend className="font-bold">{t("How long can people choose?")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {LUNCH_MINUTES.map((n) => (
            <button key={n} type="button" aria-pressed={minutes === n} onClick={() => setMinutes(n)} className={`min-h-11 rounded-xl border-[1.5px] px-4 font-bold ${minutes === n ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"}`}>
              {n < 60 ? t("{n} minutes", { n }) : t(n === 60 ? "1 hour" : "2 hours")}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-sm text-kart-muted">{t("Delivery to {area}. You can order before the time is over too.", { area: t(area.name) })}</p>
      {error && <div className="mt-3"><Problem>{t(error)}</Problem></div>}
      <PrimaryButton type="button" className="mt-4 w-full" disabled={busy} onClick={() => void start()}>{t(user ? "Start the lunch" : "Log in or sign up")}</PrimaryButton>
    </div>
  );
}

const ORDER_TEXT: Record<string, string> = {
  new: "The restaurant has the order", accepted: "The restaurant has the order", picking: "The food is being made", packed: "The food is packed",
  out: "The food is on the way", delivered: "Delivered", cancelled: "The order was cancelled",
};
function StatusText({ l }: { l: Lunch }) {
  const t = useT();
  if (l.status === "ordered") return t(ORDER_TEXT[l.order?.status ?? "new"] ?? ORDER_TEXT.new);
  if (l.status === "cancelled") return t("This lunch was called off.");
  if (l.status === "closed") return t(l.mine ? "The time to choose is over. You can order now." : "The time to choose is over.");
  return t("Choose before {time}", { time: clockIST(l.closesAt) });
}

function OneLunch({ code }: { code: string }) {
  const t = useT();
  const user = useUser((s) => s.user);
  const [l, setLunch] = useState<Lunch | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const area = useOrderArea();
  const path = `/api/lunch/${code}`;
  const areaId = area.area?.id;

  const load = useCallback(async () => {
    const r = await accountFetch<{ lunch: Lunch }>(`${path}${areaId ? `?areaId=${encodeURIComponent(areaId)}` : ""}`);
    if (r.ok) setLunch(r.data.lunch);
    else if (r.status === 404) setMissing(true);
    else setError(r.error);
  }, [path, areaId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // The order page shows orders this device knows, and this one was placed by the server.
  const orderId = l?.order?.id;
  useEffect(() => {
    if (orderId) void accountFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}`).then((r) => r.ok && useOrders.getState().mergeServerOrders([r.data.order]));
  }, [orderId]);

  /** Runs a change and shows the lunch as it is after it. */
  async function run(request: Promise<ApiResult<{ lunch: Lunch }>>) {
    setBusy(true);
    setError("");
    const r = await request;
    setBusy(false);
    if (r.ok) setLunch(r.data.lunch);
    else {
      if (r.status === 401) {
        useUser.getState().forget();
        useUser.getState().setLoginOpen(true);
      }
      await load();
      setError(r.error);
    }
    return r.ok;
  }

  if (missing) {
    return (
      <div className={`${box} text-center`}>
        <p className="text-5xl" aria-hidden>🍱</p>
        <p className="mt-2 text-lg font-extrabold">{t("This lunch was not found. Ask for the link again.")}</p>
        <Link href="/shops" className="mt-4 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">{t("See all shops")}</Link>
      </div>
    );
  }
  if (!l) return error ? <Problem>{t(error)}</Problem> : <Loading />;

  const mine = l.picks.find((p) => p.me);
  const live = l.status === "open" || l.status === "closed";
  const time = clockIST(l.closesAt);
  const invite = t("Lunch from {shop}. Choose your dish before {time}:", { shop: l.shop.name, time });
  return (
    <div className="grid gap-4">
      <section className={`${box} bg-kart-mint`}>
        <p className="text-sm font-semibold text-kart-green-dark">{l.mine ? t("Your group lunch") : l.startedBy ? t("{name}'s group lunch", { name: l.startedBy }) : t("Group lunch")}</p>
        <h2 className="text-2xl leading-tight font-extrabold">{l.shop.icon} {l.shop.name}</h2>
        <p className="mt-1 font-semibold" role="status"><StatusText l={l} /></p>
        <p className="text-sm text-kart-muted">{t(l.people === 1 ? "1 person has chosen" : "{n} people have chosen", { n: l.people })}</p>
        {l.mine && live && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${encodeURIComponent(`${invite} ${l.link}`)}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-xl bg-kart-green px-5 font-bold text-white hover:bg-kart-green-dark">{t("Share on WhatsApp")}</a>
            <CopyLink link={l.link} />
            <button type="button" className={plain} disabled={busy} onClick={() => void run(accountFetch(`${path}/more-time`, { method: "POST" }))}>{t("15 more minutes")}</button>
          </div>
        )}
      </section>

      {l.order && (
        <section className={box}>
          {l.order.pay !== null && (
            <p className="text-lg font-extrabold">{l.mine ? t("Your own part: {amount}", { amount: rupee(l.order.pay) }) : t("Give {amount} to {name}", { amount: rupee(l.order.pay), name: l.startedBy ?? t("the person who ordered") })}</p>
          )}
          {!l.mine && <p className="text-sm text-kart-muted">{t("Your dishes and an equal part of the delivery and fees.")}</p>}
          {l.order.id && <Link href={`/order/${l.order.id}`} className="mt-3 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">{t("See the order and everyone's part")}</Link>}
        </section>
      )}

      {live && <MyDishes l={l} mine={mine} busy={busy} onLeave={() => void run(accountFetch(`${path}/picks`, { method: "DELETE" }))} loggedIn={!!user} />}
      {!live && !l.mine && mine && <section className={box}><h3 className="font-bold">{t("Your dishes")}</h3><Dishes pick={mine} /></section>}
      {error && <Problem>{t(error)}</Problem>}

      {l.mine && live && l.people > 0 && (
        <>
          <section className={box}>
            <h3 className="text-lg font-extrabold">{t("Everyone's dishes")}</h3>
            <ul className="divide-y divide-kart-line">
              {l.picks.map((p) => (
                <li key={p.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <b className="min-w-0 flex-1 truncate">{p.name}</b>
                    <b className="tabular-nums">{rupee(p.subtotal)}</b>
                    {!p.me && <button type="button" disabled={busy} aria-label={t("Take {name} off the lunch", { name: p.name })} onClick={() => void run(accountFetch(`${path}/picks?person=${encodeURIComponent(p.id)}`, { method: "DELETE" }))} className="min-h-10 text-sm font-bold text-red-700 underline">{t("Remove")}</button>}
                  </div>
                  <Dishes pick={p} />
                </li>
              ))}
            </ul>
          </section>
          <PlaceIt l={l} area={area} busy={busy} onPlace={(body) => run(accountFetch(`${path}/order`, { body }))} />
        </>
      )}
      {l.mine && live && <CallOff busy={busy} onYes={() => void run(accountFetch(`${path}/cancel`, { method: "POST" }))} />}
      {l.mine && !live && <Link href="/shops" className={`${plain} grid place-items-center`}>{t("Start another lunch")}</Link>}
    </div>
  );
}

function CopyLink({ link }: { link: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={plain} onClick={() => void navigator.clipboard.writeText(link).then(() => setDone(true), () => setDone(false))}>
      {t(done ? "Copied ✓" : "Copy the link")}
    </button>
  );
}

function Dishes({ pick }: { pick: LunchPick }) {
  const t = useT();
  const unit = useUnit();
  return (
    <ul className="mt-1 text-sm">
      {pick.lines.map((x) => (
        <li key={x.productId} className="flex gap-2">
          <span aria-hidden>{x.icon}</span>
          <span className="min-w-0 flex-1">{x.qty} × {t(x.name)}, <span className="text-kart-muted">{unit(x.unit)}</span>{x.gone && <b className="text-red-700"> · {t("Sold out")}</b>}</span>
          <span className="tabular-nums">{rupee(x.price * x.qty)}</span>
        </li>
      ))}
    </ul>
  );
}

function MyDishes({ l, mine, busy, onLeave, loggedIn }: { l: Lunch; mine?: LunchPick; busy: boolean; onLeave: () => void; loggedIn: boolean }) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  if (l.status === "closed") {
    if (l.mine && !mine) return null;
    return (
      <section className={box}>
        <h3 className="font-bold">{t("Your dishes")}</h3>
        {mine ? <Dishes pick={mine} /> : <p className="text-sm text-kart-muted">{t("Ask the person who started it for more time.")}</p>}
      </section>
    );
  }
  async function choose() {
    if (!loggedIn) return useUser.getState().setLoginOpen(true);
    if (!l.myName && !name.trim()) return setError("Type your name, so the restaurant can write it on your box.");
    await chooseFor(l, name.trim());
    router.push(`/shops/${l.shop.id}`);
  }
  return (
    <section className={box}>
      <h3 className="text-lg font-extrabold">{t("Your dishes")}</h3>
      {mine && <Dishes pick={mine} />}
      {loggedIn && !l.myName && <Field label="Your name" value={name} maxLength={60} autoComplete="name" error={error} onChange={(e) => { setName(e.target.value); setError(""); }} className="mt-3" />}
      <PrimaryButton type="button" className="mt-3 w-full" disabled={busy} onClick={() => void choose()}>{t(!loggedIn ? "Log in to choose your dish" : mine ? "Change my dishes" : "Choose my dishes")}</PrimaryButton>
      {!mine && !l.mine && <p className="mt-2 text-sm text-kart-muted">{t("You pay nothing here. {name} orders for everyone, and the app shows your part.", { name: l.startedBy ?? t("The person who started it") })}</p>}
      {mine && <button type="button" disabled={busy} onClick={() => { useLunch.getState().setActive(null); onLeave(); }} className="mt-1 min-h-10 w-full text-sm font-bold text-kart-muted underline">{t("Take my dishes off")}</button>}
    </section>
  );
}

/** The address picked for the order, and the delivery area it is in. */
function useOrderArea() {
  useEffect(() => hydrateAccount(), []);
  const addresses = useAccount((s) => s.addresses);
  const pickedId = useCheckout((s) => s.selectedAddressId);
  const here = useLocation((s) => s.area.id);
  const address = addresses.find((a) => a.id === pickedId) ?? defaultAddress({ addresses });
  return { address, area: address ? areaForAddress(address.pincode, formatAddress(address), here) : null };
}

function PlaceIt({ l, area: { address, area }, busy, onPlace }: { l: Lunch; area: ReturnType<typeof useOrderArea>; busy: boolean; onPlace: (body: Record<string, unknown>) => Promise<boolean> }) {
  const t = useT();
  const [note, setNote] = useState("");
  const b = l.bill;
  const problem = address && !area ? notServedText(address.pincode) : l.problem;
  async function place() {
    if (!address || !area || !b) return;
    if (await onPlace({ address: `${address.label} · ${formatAddress(address)}`, pincode: address.pincode, spot: address.spot, areaId: area.id, note: note.trim() || undefined, expectedTotal: b.total })) window.scrollTo({ top: 0 }); // the result is at the top
  }
  return (
    <>
      <AddressSection />
      <section className={box}>
        <Field label="Note for the restaurant or rider" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
        {b && (
          <dl className="mt-4 text-sm">
            <Row k={t("Items total")} v={rupee(b.subtotal)} />
            <Row k={t("Delivery charge")} v={b.delivery ? rupee(b.delivery) : t("FREE")} />
            {b.fees.map((f) => <Row key={f.key} k={t(f.label)} v={rupee(f.amount)} />)}
            <Row bold k={t("To pay")} v={rupee(b.total)} />
          </dl>
        )}
        <p className="mt-2 text-sm text-kart-muted">{t("You pay cash or UPI at the door. Others give you their part.")}</p>
        {problem && <div className="mt-3"><Problem>{t(problem)}</Problem></div>}
        <PrimaryButton type="button" className="mt-3 w-full" disabled={busy || !address || !area || !b || !!problem} onClick={() => void place()}>
          {!address ? t("Add a delivery address first") : b ? t("Order for everyone · {amount}", { amount: rupee(b.total) }) : t("Order for everyone")}
        </PrimaryButton>
      </section>
    </>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between py-1 ${bold ? "mt-1 border-t border-dashed border-kart-line pt-2 text-base font-extrabold" : "text-kart-muted"}`}>
      <dt>{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}

function CallOff({ busy, onYes }: { busy: boolean; onYes: () => void }) {
  const t = useT();
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" onClick={() => setSure(true)} className="min-h-11 text-sm font-bold text-red-700 underline">{t("Call off this lunch")}</button>;
  return (
    <div className={box}>
      <p className="font-bold">{t("Call off this lunch? Everyone's choices will be gone.")}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} onClick={onYes} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-bold text-white">{t("Yes, call it off")}</button>
        <button type="button" onClick={() => setSure(false)} className={plain}>{t("Keep it")}</button>
      </div>
    </div>
  );
}
