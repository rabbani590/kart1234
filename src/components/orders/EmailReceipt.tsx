"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { useLang } from "@/lib/i18n/store";
import { useT } from "@/lib/i18n";
import { useAccount } from "@/lib/store/account";

/** "Email receipt": shown only when the server can send emails. */
export function EmailReceipt({ orderId }: { orderId: string }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const url = `/api/orders/${encodeURIComponent(orderId)}/receipt/email`;
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    let stale = false;
    apiFetch<{ on: boolean; email: string | null }>(url).then((r) => {
      if (stale || !r.ok) return;
      setOn(r.data.on);
      setEmail(r.data.email ?? "");
    });
    return () => {
      stale = true;
    };
  }, [url]);

  if (!on) return null;
  if (sentTo) return <p role="status" className="basis-full text-sm font-semibold text-kart-green-dark">✉️ {t("Receipt sent to {email}", { email: sentTo })}</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint">
        ✉️ {t("Email receipt")}
      </button>
    );
  }

  return (
    <form
      noValidate
      className="basis-full rounded-2xl border border-kart-line p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        const r = await apiFetch<{ email: string }>(`${url}?lang=${lang}`, { body: { email } });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        useAccount.getState().updateProfile({ email: r.data.email });
        setSentTo(r.data.email);
      }}
    >
      <label className="block text-sm font-semibold">
        {t("Your email address")}
        <input
          type="email"
          autoComplete="email"
          autoFocus
          maxLength={120}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 h-11 w-full rounded-xl border border-kart-line px-3 text-base font-normal"
        />
      </label>
      <p className="mt-1.5 text-xs text-kart-muted">{t("We will email your next receipts here too.")}</p>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{t(error)}</p>}
      <button type="submit" disabled={busy} className="mt-3 rounded-xl bg-kart-green px-5 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark disabled:opacity-50">
        {t(busy ? "Sending..." : "Send receipt")}
      </button>
    </form>
  );
}
