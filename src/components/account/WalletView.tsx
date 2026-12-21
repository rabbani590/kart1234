"use client";

import { useState } from "react";
import { rupee } from "@/lib/format";
import { dateTime } from "@/lib/format-date";
import { useRehydrate } from "@/lib/store/wishlist";
import { useWallet, walletBalance } from "@/lib/store/wallet";
import { useT } from "@/lib/i18n";

const QUICK = [100, 200, 500, 1000];
const METHODS = ["UPI", "Card", "Netbanking"];

export function WalletView() {
  useRehydrate(useWallet);
  const tr = useT();
  const txns = useWallet((s) => s.txns);
  const addMoney = useWallet((s) => s.addMoney);
  const [amount, setAmount] = useState(200);
  const [method, setMethod] = useState(METHODS[0]);
  const [done, setDone] = useState<string | null>(null);
  const valid = Number.isInteger(amount) && amount >= 10 && amount <= 10000;

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_1.2fr]">
      <section className="min-w-0">
        <div className="rounded-3xl bg-gradient-to-br from-kart-green to-kart-green-deep p-6 text-white shadow-kart-lg">
          <p className="text-sm font-semibold text-kart-lime">{tr("Kart Wallet balance")}</p>
          <p className="mt-1 text-4xl font-extrabold" aria-live="polite">
            {rupee(walletBalance(txns))}
          </p>
          <p className="mt-3 text-sm text-white/80">{tr("Refunds and cashback land here instantly. Pay in one tap at checkout.")}</p>
        </div>

        <form
          className="mt-4 rounded-3xl border border-kart-line p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            addMoney(amount, method);
            setDone(tr("{amount} added via {method}", { amount: rupee(amount), method: tr(method) }));
          }}
        >
          <h2 className="mb-3 font-bold">{tr("Add money")}</h2>
          <label className="block text-sm text-kart-muted" htmlFor="wallet-amount">
            {tr("Amount in whole rupees (₹10 to ₹10,000)")}
          </label>
          <input
            id="wallet-amount"
            type="number"
            inputMode="numeric"
            min={10}
            step={1}
            max={10000}
            value={Number.isNaN(amount) ? "" : amount}
            onChange={(e) => {
              setAmount(e.target.valueAsNumber);
              setDone(null);
            }}
            className="mt-1 h-12 w-full rounded-xl border border-kart-line bg-kart-offwhite px-4 text-lg font-bold outline-none focus:border-kart-green focus:bg-white"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setAmount(q);
                  setDone(null);
                }}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${amount === q ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line hover:border-kart-green"}`}
              >
                +{rupee(q)}
              </button>
            ))}
          </div>
          <fieldset className="mt-4">
            <legend className="mb-1.5 text-sm text-kart-muted">{tr("Pay with")}</legend>
            <div className="flex flex-wrap gap-2">
              {METHODS.map((m) => (
                <label key={m} className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-semibold ${method === m ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"}`}>
                  <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />
                  {tr(m)}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="submit"
            disabled={!valid}
            className="mt-4 h-12 w-full rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {valid ? tr("Add {amount}", { amount: rupee(amount) }) : tr("Add money")}
          </button>
          {done && <p className="mt-2 text-center text-sm font-semibold text-kart-green-dark">✓ {done} ({tr("demo, no real payment")})</p>}
        </form>
      </section>

      <section className="rounded-3xl border border-kart-line p-5">
        <h2 className="mb-2 font-bold">{tr("Transactions")}</h2>
        <ul className="divide-y divide-kart-line">
          {txns.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-full text-lg ${t.amount > 0 ? "bg-kart-mint" : "bg-kart-offwhite"}`} aria-hidden>
                {t.amount > 0 ? "↓" : "↑"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{tr(t.label)}</p>
                <p className="text-xs text-kart-muted">{dateTime(t.at)}</p>
              </div>
              <span className={`font-bold ${t.amount > 0 ? "text-kart-green" : ""}`}>
                {t.amount > 0 ? "+" : "−"}
                {rupee(Math.abs(t.amount))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
