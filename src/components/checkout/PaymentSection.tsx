"use client";

import { useState } from "react";
import { Choice, inputCls, Section } from "@/components/checkout/Section";
import {
  cardBrand,
  COD_LIMIT,
  describePayment,
  formatCardNumber,
  formatExpiry,
  KART_WALLET,
  MORE_BANKS,
  paymentTabs,
  POPULAR_BANKS,
  UPI_APPS,
  WALLETS,
  digitsOnly,
  type PaymentChoice,
  type PaymentKind,
  type PayMode,
} from "@/lib/checkout/payments";
import { PAY_AT_STORE } from "@/lib/orders";
import Link from "next/link";
import { rupee } from "@/lib/format";
import { useKhataNow } from "@/components/khata/useKhataNow";
import { useWallet } from "@/lib/store/wallet";
import { useT } from "@/lib/i18n";

const DEFAULTS: Record<PaymentKind, PaymentChoice> = {
  online: { kind: "online" },
  upi: { kind: "upi", app: "gpay" },
  card: { kind: "card", number: "", name: "", expiry: "", cvv: "" },
  netbanking: { kind: "netbanking", bank: "" },
  wallet: { kind: "wallet", wallet: "" },
  cod: { kind: "cod", mode: "cash" },
  khata: { kind: "khata", available: 0 },
};

export function PaymentSection({
  value,
  onChange,
  grand,
  mode,
  local = false,
  pickup = false,
}: {
  value: PaymentChoice;
  onChange: (p: PaymentChoice) => void;
  grand: number;
  mode: PayMode;
  local?: boolean; // a local shop's order
  pickup?: boolean; // collected from the store: "cash on delivery" becomes "pay at the store"
}) {
  // Remember what was typed in each tab while switching between them.
  const t = useT();
  const [drafts, setDrafts] = useState(mode === "demo" ? DEFAULTS : { ...DEFAULTS, wallet: { kind: "wallet" as const, wallet: KART_WALLET } });
  const tabs = paymentTabs(mode, local);
  const khata = useKhataNow();
  const update = (p: PaymentChoice) => {
    setDrafts((d) => ({ ...d, [p.kind]: p }));
    onChange(p);
  };

  return (
    <Section step={3} title="Payment" summary={t(describePayment(value, pickup))}>
      <div className="grid gap-3 md:grid-cols-[220px_1fr]">
        <div role="tablist" aria-label={t("Payment methods")} className="grid grid-cols-2 gap-2 md:flex md:flex-col">
          {tabs.map((tab) => {
            const active = value.kind === tab.kind;
            return (
              <button
                key={tab.kind}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(tab.kind === "khata" ? { kind: "khata", available: khata.available } : drafts[tab.kind])}
                className={`flex min-w-0 items-center gap-2 rounded-2xl border-[1.5px] px-2.5 md:shrink-0 md:gap-2.5 md:px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                  active ? "border-kart-green bg-kart-mint text-kart-green-deep" : "border-kart-line hover:border-kart-green/50"
                }`}
              >
                <span className="text-xl">{tab.icon}</span>
                <span>{t(pickup && tab.kind === "cod" ? PAY_AT_STORE : tab.label)}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" className="rounded-2xl bg-kart-offwhite p-3.5">
          <p className="mb-3 text-[13px] text-kart-muted">{t(pickup && value.kind === "cod" ? "Pay cash or UPI when you collect your order" : (tabs.find((tab) => tab.kind === value.kind)?.hint ?? ""))}</p>
          {value.kind === "online" && <p className="text-sm">{t("You pay on the secure page of Cashfree Payments. Your order is placed as soon as you have paid.")}</p>}
          {value.kind === "upi" && <UpiPanel value={value} onChange={update} />}
          {value.kind === "card" && <CardPanel value={value} onChange={update} />}
          {value.kind === "netbanking" && <BankPanel value={value} onChange={update} />}
          {value.kind === "wallet" && <WalletPanel value={value} onChange={update} grand={grand} mode={mode} />}
          {value.kind === "cod" && !(pickup && grand <= COD_LIMIT) && <CodPanel value={value} onChange={update} grand={grand} />}
          {value.kind === "khata" && <KhataPanel grand={grand} />}
          {mode === "demo" && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-kart-muted">
              🔒 {t("Payments are secured and encrypted. Demo mode: no money is charged.")}
            </p>
          )}
        </div>
      </div>
    </Section>
  );
}

type P<K extends PaymentKind> = { value: Extract<PaymentChoice, { kind: K }>; onChange: (p: PaymentChoice) => void };

function UpiPanel({ value, onChange }: P<"upi">) {
  const t = useT();
  return (
    <div>
      <div role="radiogroup" aria-label={t("UPI app")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {UPI_APPS.map((a) => (
          <Choice
            key={a.id}
            selected={value.app === a.id}
            onSelect={() => onChange({ ...value, app: a.id })}
            className="text-sm font-bold"
          >
            <span className="mr-1.5">{a.icon}</span>
            {t(a.name)}
          </Choice>
        ))}
      </div>
      {value.app === "other" && (
        <label className="mt-3 block text-[13px] font-semibold text-kart-muted">
          UPI ID
          <input
            className={`${inputCls} mt-1`}
            placeholder="yourname@okbank"
            autoCapitalize="off"
            value={value.vpa ?? ""}
            onChange={(e) => onChange({ ...value, vpa: e.target.value.trim() })}
          />
        </label>
      )}
      {value.app !== "other" && (
        <p className="mt-3 text-[13px] text-kart-muted">
          {t("We'll send a payment request to your {app} app. Approve it to place the order.", {
            app: UPI_APPS.find((a) => a.id === value.app)?.name ?? "",
          })}
        </p>
      )}
    </div>
  );
}

function CardPanel({ value, onChange }: P<"card">) {
  const brand = cardBrand(value.number);
  const amex = brand === "Amex";
  const t = useT();
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <label className="col-span-2 block text-[13px] font-semibold text-kart-muted">
        {t("Card number")}
        <div className="relative mt-1">
          <input
            className={inputCls}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 5678 9012 3456"
            value={value.number}
            onChange={(e) => onChange({ ...value, number: formatCardNumber(e.target.value) })}
          />
          {brand && (
            <span className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md bg-kart-mint px-2 py-0.5 text-xs font-extrabold text-kart-green-deep">
              {brand}
            </span>
          )}
        </div>
      </label>
      <label className="col-span-2 block text-[13px] font-semibold text-kart-muted">
        {t("Name on card")}
        <input
          className={`${inputCls} mt-1`}
          autoComplete="cc-name"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </label>
      <label className="block text-[13px] font-semibold text-kart-muted">
        {t("Expiry")}
        <input
          className={`${inputCls} mt-1`}
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM/YY"
          value={value.expiry}
          onChange={(e) => onChange({ ...value, expiry: formatExpiry(e.target.value) })}
        />
      </label>
      <label className="block text-[13px] font-semibold text-kart-muted">
        CVV
        <input
          className={`${inputCls} mt-1`}
          inputMode="numeric"
          type="password"
          autoComplete="cc-csc"
          placeholder={t(amex ? "4 digits" : "3 digits")}
          value={value.cvv}
          onChange={(e) => onChange({ ...value, cvv: digitsOnly(e.target.value).slice(0, amex ? 4 : 3) })}
        />
      </label>
      <p className="col-span-2 text-xs text-kart-muted">{t("Test card: 4111 1111 1111 1111, any future expiry, any CVV.")}</p>
    </div>
  );
}

function BankPanel({ value, onChange }: P<"netbanking">) {
  const isPopular = POPULAR_BANKS.some((b) => b.id === value.bank);
  const t = useT();
  return (
    <div>
      <div role="radiogroup" aria-label={t("Popular banks")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {POPULAR_BANKS.map((b) => (
          <Choice
            key={b.id}
            selected={value.bank === b.id}
            onSelect={() => onChange({ ...value, bank: b.id })}
            className="text-sm font-bold"
          >
            🏦 {b.name}
          </Choice>
        ))}
      </div>
      <label className="mt-3 block text-[13px] font-semibold text-kart-muted">
        {t("Other banks")}
        <select
          className={`${inputCls} mt-1`}
          value={isPopular ? "" : value.bank}
          onChange={(e) => onChange({ ...value, bank: e.target.value })}
        >
          <option value="">{t("Select your bank")}</option>
          {MORE_BANKS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function WalletPanel({ value, onChange, grand, mode }: P<"wallet"> & { grand: number; mode: PayMode }) {
  const t = useT();
  const { balance, shared } = useWallet();
  return (
    <div role="radiogroup" aria-label={t("Wallets")} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {WALLETS.filter((w) => mode === "demo" || w.id === KART_WALLET).map((w) => (
        <Choice
          key={w.id}
          selected={value.wallet === w.id}
          onSelect={() => onChange({ ...value, wallet: w.id })}
          className="text-sm font-bold"
        >
          <span className="mr-1.5">{w.icon}</span>
          {w.name}
          {w.id === KART_WALLET && (
            <span className={`block text-[13px] font-semibold ${balance < grand ? "text-red-600" : "text-kart-green-dark"}`}>
              {t(balance < grand ? "{amount} available, not enough for this order" : "{amount} available", { amount: rupee(balance) })}
              {shared && ` · ${shared.family}`}
            </span>
          )}
        </Choice>
      ))}
    </div>
  );
}

function CodPanel({ value, onChange, grand }: P<"cod"> & { grand: number }) {
  const t = useT();
  if (grand > COD_LIMIT) {
    return (
      <p className="rounded-xl bg-white p-3 text-sm">
        {t("Cash on delivery is available for orders up to {amount}. Please choose another method for this order.", {
          amount: rupee(COD_LIMIT),
        })}
      </p>
    );
  }
  return (
    <div role="radiogroup" aria-label={t("Pay on delivery")} className="grid gap-2 sm:grid-cols-2">
      <Choice selected={value.mode === "cash"} onSelect={() => onChange({ ...value, mode: "cash" })}>
        <b className="block text-sm">💵 {t("Cash")}</b>
        <span className="text-[13px] text-kart-muted">{t("Keep {amount} ready, change may be limited", { amount: rupee(grand) })}</span>
      </Choice>
      <Choice
        selected={value.mode === "upi-on-delivery"}
        onSelect={() => onChange({ ...value, mode: "upi-on-delivery" })}
      >
        <b className="block text-sm">📷 {t("Scan UPI QR at door")}</b>
        <span className="text-[13px] text-kart-muted">{t("Pay with any UPI app when it arrives")}</span>
      </Choice>
    </div>
  );
}

function KhataPanel({ grand }: { grand: number }) {
  const t = useT();
  const k = useKhataNow();
  if (!k.ready) return null;
  if (k.status !== "approved") {
    return (
      <div className="rounded-xl bg-white p-3 text-sm">
        <p className="font-semibold">
          {k.status === "pending"
            ? t("Your khata request is waiting for the store to approve it.")
            : k.status === "paused"
              ? t("Your khata is paused. Please clear the dues or call the store.")
              : t("Regular customers can buy now and pay at the end of the month.")}
        </p>
        <Link href="/account/khata" className="mt-2 inline-block font-bold text-kart-green">
          📒 {k.status === "none" ? t("Open a khata") : t("View my khata")} ›
        </Link>
      </div>
    );
  }
  const short = grand > k.available;
  return (
    <div className="rounded-xl bg-white p-3 text-sm">
      <div className="flex justify-between gap-3">
        <span className="text-kart-muted">{t("Due on khata now")}</span>
        <b>{rupee(k.due)}</b>
      </div>
      <div className="mt-1 flex justify-between gap-3">
        <span className="text-kart-muted">{t("Left to use this month")}</span>
        <b className={short ? "text-red-600" : "text-kart-green-dark"}>{rupee(k.available)}</b>
      </div>
      <p className={`mt-2 text-[13px] ${short ? "font-semibold text-red-600" : "text-kart-muted"}`}>
        {short
          ? t("This order is more than your khata limit. Remove a few items or pay another way.")
          : t("{amount} will be added to your khata. Pay by {date}.", { amount: rupee(grand), date: k.dueByLabel })}
      </p>
    </div>
  );
}
