"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { useKhataNow } from "@/components/khata/useKhataNow";
import { dateTime } from "@/lib/format-date";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { deliveredCount, KHATA_TRUSTED_ORDERS, useKhata } from "@/lib/store/khata";
import { useNow, useOrders } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { useAccount } from "@/lib/store/account";

const PAY_METHODS = ["UPI", "Cash at store"];

// The shopper's credit book: apply, see what's due, and settle it.
export function KhataView() {
  const t = useT();
  const k = useKhataNow();
  const actions = useKhata();
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const user = useUser((s) => s.user);
  const profile = useAccount((s) => s.profile);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tried, setTried] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [paidMsg, setPaidMsg] = useState("");
  if (!k.ready) return <Loading />;

  const delivered = deliveredCount(orders, now);

  if (k.status === "none") {
    const nm = name || profile.name || user?.name || "";
    const ph = phone || profile.phone || user?.phone || "";
    const ok = nm.trim().length >= 2 && /^[6-9]\d{9}$/.test(ph);
    return (
      <div>
        <PageTitle>📒 {t("Khata")}</PageTitle>
        <div className="rounded-3xl bg-gradient-to-br from-amber-100 to-orange-50 p-5">
          <h2 className="text-xl font-extrabold">{t("Buy now, pay at the end of the month")}</h2>
          <p className="mt-1 text-kart-ink/80">{t("Just like your kirana shop's khata book. No interest, no card needed.")}</p>
          <ul className="mt-3 grid gap-1.5 text-sm">
            {[
              "Monthly limit of ₹2,000 to start, more as you shop",
              "Pay once a month by UPI or cash at the store",
              "Every order is listed, so you always know what you owe",
            ].map((x) => (
              <li key={x}>✓ {t(x)}</li>
            ))}
          </ul>
        </div>
        <form
          className="mt-4 grid gap-3 rounded-3xl border border-kart-line p-5 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (ok) actions.apply(nm.trim(), ph, delivered);
          }}
        >
          <Field label="Full name" value={nm} onChange={(e) => setName(e.target.value)} error={tried && nm.trim().length < 2 ? "Enter your name" : undefined} />
          <Field label="Mobile number" value={ph} inputMode="numeric" maxLength={10} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} error={tried && !/^[6-9]\d{9}$/.test(ph) ? "Enter a valid 10-digit mobile number" : undefined} />
          <p className="text-sm text-kart-muted sm:col-span-2">
            {delivered >= KHATA_TRUSTED_ORDERS
              ? t("You're a regular with {n} delivered orders, so your khata opens right away.", { n: delivered })
              : t("The store approves new khatas. Regulars with {n}+ delivered orders get it at once.", { n: KHATA_TRUSTED_ORDERS })}
          </p>
          <PrimaryButton type="submit" className="sm:col-span-2">{t("Open my khata")}</PrimaryButton>
        </form>
      </div>
    );
  }

  const entries = [
    ...k.bought.map((o) => ({ id: o.id, at: o.placedAt, label: t("Order #{id}", { id: o.id }), amount: o.total, href: `/account/orders/${o.id}` })),
    ...k.payments.map((p) => ({ id: p.id, at: p.at, label: t("Paid by {method}", { method: t(p.method) }), amount: -p.amount, href: "" })),
  ].sort((a, b) => b.at - a.at);
  const used = k.limit ? Math.min(100, Math.round((k.due / k.limit) * 100)) : 0;

  return (
    <div>
      <PageTitle>📒 {t("Khata")}</PageTitle>
      {k.status === "pending" && (
        <p className="mb-4 rounded-2xl bg-amber-50 p-4 text-amber-900">⏳ {t("Your khata request is waiting for the store to approve it.")}</p>
      )}
      {k.status === "paused" && (
        <p className="mb-4 rounded-2xl bg-red-50 p-4 text-red-800">⏸ {t("Your khata is paused. Please clear the dues or call the store.")}</p>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_1.2fr]">
        <section className="min-w-0">
          <div className="rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 p-6 text-white shadow-kart-lg">
            <p className="text-sm font-semibold opacity-90">{t("Due now")}</p>
            <p className="mt-1 text-4xl font-extrabold">{rupee(k.due)}</p>
            <p className="mt-1 text-sm opacity-90">{t("Pay by {date}", { date: k.dueByLabel })}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/30">
              <div className="h-full rounded-full bg-white" style={{ width: `${used}%` }} />
            </div>
            <p className="mt-1.5 text-xs opacity-90">
              {t("{left} left of your {limit} monthly limit", { left: rupee(k.available), limit: rupee(k.limit) })}
            </p>
          </div>
          {k.overdue > 0 && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">{t("{amount} from last month is overdue.", { amount: rupee(k.overdue) })}</p>}

          {k.due > 0 && (
            <form
              className="mt-4 rounded-3xl border border-kart-line p-5"
              onSubmit={(e) => {
                e.preventDefault();
                const n = Math.min(Number(amount || k.due), k.due);
                if (!(n > 0)) return;
                actions.pay(n, method);
                setPaidMsg(t("{amount} paid. Thank you!", { amount: rupee(n) }));
                setAmount("");
              }}
            >
              <h2 className="font-bold">{t("Pay your khata")}</h2>
              <label className="mt-3 block text-sm">
                <span className="mb-1 block font-semibold">{t("Amount")}</span>
                <input
                  inputMode="numeric"
                  value={amount}
                  placeholder={String(k.due)}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                  className="h-11 w-full rounded-xl border border-kart-line px-3.5 text-base outline-none focus:border-kart-green"
                />
              </label>
              <div className="mt-3 flex gap-2">
                {PAY_METHODS.map((m) => (
                  <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-sm font-bold ${method === m ? "border-kart-green bg-kart-mint" : "border-kart-line"}`}>
                    {t(m)}
                  </button>
                ))}
              </div>
              <PrimaryButton type="submit" className="mt-4 w-full">{t("Pay {amount}", { amount: rupee(Math.min(Number(amount || k.due), k.due)) })}</PrimaryButton>
              <p className="mt-2 text-xs text-kart-muted">{t("Demo mode: no money is charged.")}</p>
            </form>
          )}
          {paidMsg && <p className="mt-3 rounded-2xl bg-kart-mint p-3 font-semibold text-kart-green-deep" role="status">✅ {paidMsg}</p>}
          {k.status === "approved" && (
            <p className="mt-4 text-sm text-kart-muted">
              {t("At checkout, choose “Khata (pay later)” under Payment.")} <Link href="/" className="font-semibold text-kart-green">{t("Start shopping")}</Link>
            </p>
          )}
        </section>

        <section className="min-w-0 rounded-3xl border border-kart-line p-5">
          <h2 className="font-bold">{t("Khata book")}</h2>
          {entries.length ? (
            <ul className="mt-2">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 border-b border-kart-line py-3 last:border-b-0">
                  <span className="min-w-0">
                    {e.href ? (
                      <Link href={e.href} className="block font-semibold hover:text-kart-green">{e.label}</Link>
                    ) : (
                      <b className="block">{e.label}</b>
                    )}
                    <span className="text-xs text-kart-muted">{dateTime(new Date(e.at).toISOString())}</span>
                  </span>
                  <span className={`shrink-0 font-bold tabular-nums ${e.amount < 0 ? "text-kart-green-dark" : ""}`}>
                    {e.amount < 0 ? `− ${rupee(-e.amount)}` : `+ ${rupee(e.amount)}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-kart-muted">{t("Nothing here yet. Orders you put on khata show up here.")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
