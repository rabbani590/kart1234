"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GhostButton, Loading, PrimaryButton } from "@/components/account/ui";
import { Choice } from "@/components/checkout/Section";
import { ShareTogether } from "@/components/together/ShareTogether";
import { accountFetch } from "@/lib/account-fetch";
import { serviceAreas } from "@/lib/data/serviceability";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { DELIVERY_FEE, FREE_DELIVERY_ABOVE } from "@/lib/pricing";
import { useCart } from "@/lib/store/cart";
import { useLocation } from "@/lib/store/location";
import { useNow } from "@/lib/store/orders";
import { useTogether, useTogetherGroup } from "@/lib/store/together";
import { useUser } from "@/lib/store/user";
import { useRehydrate } from "@/lib/store/wishlist";
import { clockIST, MAX_HOMES, MIN_ITEMS, OPEN_MINUTES, sharedDelivery, type TogetherGroup } from "@/lib/together";

const box = "rounded-3xl border border-kart-line bg-white p-5";

export function TogetherView() {
  useRehydrate(useTogether);
  const given = (useSearchParams().get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  return given ? <Shared code={given} /> : <Start />;
}

// ---------- Starting one ----------

function Start() {
  const t = useT();
  const router = useRouter();
  const phone = useUser((s) => s.user?.phone);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const area = useLocation((s) => s.area);
  const pickArea = useLocation((s) => s.setOpen);
  const saved = useTogether((s) => s.code);
  const [minutes, setMinutes] = useState<number>(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<TogetherGroup | null>(null);
  useEffect(() => {
    if (!phone) return;
    let gone = false;
    void accountFetch<{ group: TogetherGroup | null }>("/api/together").then((r) => !gone && setOpen(r.ok ? r.data.group : null));
    return () => {
      gone = true;
    };
  }, [phone]);

  const start = async () => {
    if (!phone) return setLoginOpen(true);
    setBusy(true);
    setError("");
    const r = await accountFetch<{ group: TogetherGroup }>("/api/together", { body: { areaId: area.id, minutes } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    useTogether.getState().setCode(r.data.group.code);
    router.push(`/together?code=${r.data.group.code}`);
  };
  const current = (phone && open?.code) || saved;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {current && (
        <Link href={`/together?code=${current}`} className="flex items-center gap-3 rounded-2xl bg-kart-mint p-4 font-bold text-kart-green-deep hover:bg-kart-mint-2">
          <span className="text-2xl" aria-hidden>👥</span>
          <span className="flex-1">{t("Open your shared order")}</span>
          <span aria-hidden>›</span>
        </Link>
      )}
      <HowItWorks />
      <div className={box}>
        <h2 className="text-lg font-extrabold">{t("Start a shared order")}</h2>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-kart-offwhite p-3.5">
          <span className="min-w-0">
            <span className="block text-[13px] text-kart-muted">{t("Your delivery area")}</span>
            <b className="block">📍 {t(area.name)}</b>
          </span>
          <button type="button" onClick={() => pickArea(true)} className="shrink-0 px-2 py-1.5 font-bold text-kart-green underline">
            {t("Change")}
          </button>
        </div>
        <p className="mt-4 mb-2 text-sm font-bold" id="together-time">{t("How long can neighbours join?")}</p>
        <div role="radiogroup" aria-labelledby="together-time" className="grid grid-cols-3 gap-2">
          {OPEN_MINUTES.map((m) => (
            <Choice key={m} selected={minutes === m} onSelect={() => setMinutes(m)} className="text-center text-sm font-bold">
              {m < 60 ? t("{n} minutes", { n: m }) : t(m === 60 ? "1 hour" : "{n} hours", { n: m / 60 })}
            </Choice>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{t(error)}</p>}
        <PrimaryButton type="button" onClick={start} disabled={busy} className="mt-4 w-full">
          {t(phone ? "Start and get the link" : "Log in to start")}
        </PrimaryButton>
      </div>
      <Rules />
    </div>
  );
}

function HowItWorks() {
  const t = useT();
  const steps = [
    t("Start a shared order and send the link to people on your street."),
    t("Each home adds its own items and pays its own bill. Nobody sees what the others buy."),
    t("When the time is over, one rider brings everything and the delivery charge is split."),
  ];
  return (
    <div className="rounded-3xl bg-kart-mint p-5">
      <p className="text-lg font-extrabold text-kart-green-deep">
        {t("Pay as low as {low} for delivery, not {full}", { low: rupee(sharedDelivery(MAX_HOMES)), full: rupee(DELIVERY_FEE) })}
      </p>
      <ol className="mt-3 grid gap-2.5 text-sm">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-kart-green text-xs font-bold text-white">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
        {[2, 3, 4, 5].map((n) => (
          <div key={n} className="rounded-xl bg-white px-1 py-2">
            <span className="block text-xs text-kart-muted">{t("{n} homes", { n })}</span>
            <b>{rupee(sharedDelivery(n))}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function Rules() {
  const t = useT();
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm text-kart-muted">
      <li>{t("Up to {n} homes in the same delivery area, with items for {amount} or more from each home.", { n: MAX_HOMES, amount: rupee(MIN_ITEMS) })}</li>
      <li>{t("You pay the normal {amount} when you order. When neighbours join, the difference comes back the way you paid. Cash and khata bills get lower.", { amount: rupee(DELIVERY_FEE) })}</li>
      <li>{t("If nobody joins, it is a normal order with the normal delivery charge.")}</li>
      <li>{t("Delivery is still free when your items cost {amount} or more.", { amount: rupee(FREE_DELIVERY_ABOVE) })}</li>
      <li>{t("You can cancel until the shared order closes. After that, please call the store.")}</li>
    </ul>
  );
}

// ---------- One shared order ----------

function Shared({ code }: { code: string }) {
  const t = useT();
  const { group: g, error, look } = useTogetherGroup(code);
  if (g === undefined) return <Loading />;
  if (!g) {
    return (
      <Note icon="🔎" title={t(error)}>
        <NewOne />
      </Note>
    );
  }
  return g.open ? <Open g={g} look={look} /> : <Closed g={g} />;
}

function Open({ g, look }: { g: TogetherGroup; look: () => Promise<void> }) {
  const t = useT();
  const router = useRouter();
  const now = useNow();
  const loggedIn = useUser((s) => !!s.user);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const hasItems = useCart((s) => Object.keys(s.items).length > 0);
  const setCode = useTogether((s) => s.setCode);
  const area = useLocation((s) => s.area);
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const left = now ? Math.max(0, Math.round((g.closesAt - now) / 60_000)) : null;
  const full = g.homes >= g.maxHomes;

  const join = () => {
    setCode(g.code);
    const theirs = serviceAreas.find((a) => a.id === g.areaId);
    if (theirs && area.id !== g.areaId) useLocation.getState().setArea(theirs); // prices, stock and the address go by the area
    router.push(hasItems ? "/cart" : "/");
  };
  const end = async () => {
    setBusy(true);
    const r = await accountFetch(`/api/together/${g.code}/close`, { method: "POST" });
    setBusy(false);
    setEnding(false);
    if (!r.ok) return setError(r.error);
    if (!g.myOrderId) setCode(null);
    void look();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="rounded-3xl bg-kart-green p-5 text-white" aria-live="polite">
        <p className="text-sm opacity-90">
          {g.mine ? t("Your shared order") : g.startedBy ? t("{name} invited you", { name: g.startedBy }) : t("Your neighbour invited you")} · 📍 {t(g.areaName)}
        </p>
        <p className="mt-1 text-2xl font-extrabold">{t("Join before {time}", { time: clockIST(g.closesAt) })}</p>
        {left !== null && <p className="text-sm opacity-90">{t("{n} minutes left", { n: left })}</p>}
        <Homes n={g.homes} max={g.maxHomes} />
        <p className="mt-3 font-bold">
          {g.homes < 2
            ? t("Delivery is {full} for one home, and {amount} each when 2 homes order.", { full: rupee(g.deliveryFee), amount: rupee(sharedDelivery(2)) })
            : full
              ? t("Delivery is {amount} for each home.", { amount: rupee(g.deliveryNow) })
              : t("Delivery is {amount} each now, and {next} each when one more home orders.", { amount: rupee(g.deliveryNow), next: rupee(g.deliveryNext) })}
        </p>
      </section>

      {g.myOrderId ? (
        <div className={box}>
          <p className="font-bold">✅ {t("Your order is in. We pack it when the shared order closes.")}</p>
          <Link href={`/order/${g.myOrderId}`} className="mt-3 block rounded-xl border-[1.5px] border-kart-green py-3 text-center font-bold text-kart-green hover:bg-kart-mint">
            {t("See my order")}
          </Link>
        </div>
      ) : full ? (
        <p className={box}>{t("This shared order is full. You can start your own.")}</p>
      ) : (
        <div className={box}>
          <p className="text-sm text-kart-muted">{t("Add your own items for {amount} or more and pay your own bill. Your neighbours see only how many homes joined.", { amount: rupee(g.minItems) })}</p>
          <PrimaryButton type="button" onClick={loggedIn ? join : () => setLoginOpen(true)} className="mt-3 w-full">
            {t(!loggedIn ? "Log in to join" : hasItems ? "Order with my cart" : "Add my items")}
          </PrimaryButton>
        </div>
      )}

      {!full && (
        <div className={box}>
          <p className="mb-3 font-bold">{t("Tell your neighbours")}</p>
          <ShareTogether link={g.link} area={g.areaName} closesAt={g.closesAt} />
        </div>
      )}

      {g.mine && (
        <div className={box}>
          {ending ? (
            <>
              <p className="font-bold">{t("Close it now? Nobody can join after that, and the store starts packing.")}</p>
              <div className="mt-3 flex gap-2">
                <PrimaryButton type="button" disabled={busy} onClick={end} className="flex-1">{t("Yes, close it")}</PrimaryButton>
                <GhostButton type="button" onClick={() => setEnding(false)} className="flex-1">{t("Keep it open")}</GhostButton>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setEnding(true)} className="w-full py-1 text-left font-bold text-kart-green-dark underline">
              {t("Everyone is in? Close it now")}
            </button>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-red-600">{t(error)}</p>}
        </div>
      )}
    </div>
  );
}

function Homes({ n, max }: { n: number; max: number }) {
  const t = useT();
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={`grid h-9 w-9 place-items-center rounded-full text-lg ${i < n ? "bg-white" : "border-2 border-dashed border-white/50"}`}>{i < n ? "🏠" : ""}</span>
        ))}
      </span>
      <span className="font-bold">{n ? t(n === 1 ? "{n} home is in" : "{n} homes are in", { n }) : t("No home has ordered yet")}</span>
    </div>
  );
}

function Closed({ g }: { g: TogetherGroup }) {
  const t = useT();
  return (
    <Note icon="🛵" title={t("This shared order has closed")}>
      {g.homes > 1 && <p>{t("{n} homes shared it. Delivery is {amount} for each home.", { n: g.homes, amount: rupee(g.deliveryNow) })}</p>}
      {g.myOrderId ? (
        <Link href={`/order/${g.myOrderId}`} className="mt-4 block rounded-xl bg-kart-green py-3 font-bold text-white hover:bg-kart-green-dark">
          {t("See my order")}
        </Link>
      ) : (
        <NewOne />
      )}
    </Note>
  );
}

function NewOne() {
  const t = useT();
  const code = useTogether((s) => s.code);
  return (
    <Link href="/together" onClick={() => code && useTogether.getState().setCode(null)} className="mt-4 block rounded-xl bg-kart-green py-3 font-bold text-white hover:bg-kart-green-dark">
      {t("Start a new one")}
    </Link>
  );
}

function Note({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <div className={`${box} text-center`}>
      <p className="text-5xl" aria-hidden>{icon}</p>
      <p className="mt-2 text-lg font-extrabold">{title}</p>
      {children}
    </div>
  );
}
