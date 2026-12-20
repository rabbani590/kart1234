"use client";

import { useState } from "react";
import { cardBrand, paymentLabel, useAccount } from "@/lib/store/account";
import { EmptyState, Field, GhostButton, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { useT } from "@/lib/i18n";

const UPI_RE = /^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9]{1,64}$/i;

function luhnOk(n: string) {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return n.length >= 12 && sum % 10 === 0;
}

function expiryOk(v: string) {
  const m = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(v);
  if (!m) return false;
  const now = new Date();
  const y = 2000 + Number(m[2]);
  return y > now.getFullYear() || (y === now.getFullYear() && Number(m[1]) >= now.getMonth() + 1);
}

function UpiForm({ onDone }: { onDone: () => void }) {
  const addUpi = useAccount((s) => s.addUpi);
  const t = useT();
  const [vpa, setVpa] = useState("");
  const [tried, setTried] = useState(false);
  const error = UPI_RE.test(vpa.trim()) ? undefined : "Enter a UPI ID like name@okhdfcbank";
  return (
    <form
      noValidate
      className="grid gap-3 rounded-3xl border border-kart-line p-5"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (error) return;
        addUpi(vpa);
        onDone();
      }}
    >
      <Field label="UPI ID" value={vpa} placeholder="yourname@upi" autoCapitalize="none" autoFocus
        error={tried ? error : undefined} onChange={(e) => setVpa(e.target.value)} />
      <div className="flex gap-2">
        <PrimaryButton type="submit">{t("Save UPI ID")}</PrimaryButton>
        <GhostButton type="button" onClick={onDone}>
          {t("Cancel")}
        </GhostButton>
      </div>
    </form>
  );
}

function CardForm({ onDone }: { onDone: () => void }) {
  const addCard = useAccount((s) => s.addCard);
  const t = useT();
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const digits = number.replace(/\D/g, "");
  const errors = {
    number: luhnOk(digits) ? undefined : "Enter a valid card number",
    expiry: expiryOk(expiry) ? undefined : "Use MM/YY, not expired",
    name: name.trim() ? undefined : "Enter the name on the card",
  };
  return (
    <form
      noValidate
      className="grid gap-3 rounded-3xl border border-kart-line p-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (errors.number || errors.expiry || errors.name) return;
        addCard({ number: digits, expiry, nameOnCard: name });
        onDone();
      }}
    >
      <Field
        label={`${t("Card number")}${digits.length >= 2 ? ` · ${cardBrand(digits)}` : ""}`}
        value={number}
        inputMode="numeric"
        autoComplete="cc-number"
        autoFocus
        maxLength={23}
        className="sm:col-span-2"
        error={tried ? errors.number : undefined}
        onChange={(e) => setNumber(e.target.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "))}
      />
      <Field
        label="Expiry (MM/YY)"
        value={expiry}
        inputMode="numeric"
        autoComplete="cc-exp"
        placeholder="MM/YY"
        maxLength={5}
        error={tried ? errors.expiry : undefined}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "").slice(0, 4);
          setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
        }}
      />
      <Field label="Name on card" value={name} autoComplete="cc-name" error={tried ? errors.name : undefined}
        onChange={(e) => setName(e.target.value)} />
      <p className="text-xs text-kart-muted sm:col-span-2">
        🔒 {t("We keep only the card brand, last 4 digits and expiry. CVV is asked at payment and never saved.")}
      </p>
      <div className="flex gap-2 sm:col-span-2">
        <PrimaryButton type="submit">{t("Save card")}</PrimaryButton>
        <GhostButton type="button" onClick={onDone}>
          {t("Cancel")}
        </GhostButton>
      </div>
    </form>
  );
}

export function PaymentMethods() {
  const { hydrated, payments, removePayment, setDefaultPayment } = useAccount();
  const [adding, setAdding] = useState<"upi" | "card" | null>(null);
  const t = useT();
  if (!hydrated) return <Loading />;

  return (
    <div>
      <PageTitle>{t("Payment methods")}</PageTitle>

      {adding === null && (
        <div className="mb-4 flex flex-wrap gap-2">
          <PrimaryButton type="button" className="text-sm" onClick={() => setAdding("upi")}>
            + {t("Add UPI ID")}
          </PrimaryButton>
          <PrimaryButton type="button" className="text-sm" onClick={() => setAdding("card")}>
            + {t("Add card")}
          </PrimaryButton>
        </div>
      )}
      {adding && (
        <div className="mb-4">
          {adding === "upi" ? <UpiForm onDone={() => setAdding(null)} /> : <CardForm onDone={() => setAdding(null)} />}
        </div>
      )}

      {payments.length === 0 ? (
        adding === null && (
          <EmptyState icon="💳" title="No saved payment methods">
            {t("Save a UPI ID or card to pay faster at checkout.")}
          </EmptyState>
        )
      ) : (
        <ul className="grid gap-3">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-kart-line p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kart-mint text-xl" aria-hidden>
                {p.kind === "upi" ? "⚡" : "💳"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="truncate">{paymentLabel(p)}</b>
                  {p.isDefault && (
                    <span className="rounded-full bg-kart-green px-2 py-0.5 text-[11px] font-bold text-white">{t("DEFAULT")}</span>
                  )}
                </div>
                <small className="text-kart-muted">
                  {p.kind === "upi" ? "UPI" : `${p.nameOnCard} · ${t("Expires {date}", { date: p.expiry })}`}
                </small>
              </div>
              <div className="flex flex-col gap-1 sm:flex-row">
                {!p.isDefault && (
                  <GhostButton type="button" onClick={() => setDefaultPayment(p.id)}>
                    {t("Set default")}
                  </GhostButton>
                )}
                <GhostButton type="button" className="text-red-600 hover:bg-red-50" onClick={() => removePayment(p.id)}
                  aria-label={`${t("Remove")} ${paymentLabel(p)}`}>
                  {t("Remove")}
                </GhostButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-5 rounded-2xl bg-kart-offwhite p-4 text-sm text-kart-muted">
        {t("Netbanking, wallets and cash on delivery are always available at checkout and don't need saving.")}
      </p>
    </div>
  );
}
