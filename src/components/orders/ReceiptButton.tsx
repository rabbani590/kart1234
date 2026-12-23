"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n/store";
import { useT } from "@/lib/i18n";
import { orderProgress, type Order } from "@/lib/orders";
import { useNow } from "@/lib/store/orders";
import { EmailReceipt } from "./EmailReceipt";

/** Saves the order's receipt as a PDF, in the language the shop is shown in. */
export function ReceiptButton({ order }: { order: Order }) {
  const t = useT();
  const now = useNow();
  const lang = useLang((s) => s.lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!now || !(order.cancelledAt ? order.cancel?.refund : orderProgress(order, now).delivered)) return null;

  async function download() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/receipt?lang=${lang}`, { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error?.message ?? "Something went wrong. Please try again.");
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await res.blob());
      link.download = `Pakkinti-Basket-${order.id}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch {
      setError("Couldn't reach Pakkinti Basket. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => void download()} className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint disabled:opacity-50">
        ⬇ {t("Download receipt")}
      </button>
      <EmailReceipt orderId={order.id} />
      {error && <p role="alert" className="basis-full text-sm font-semibold text-red-600">{t(error)}</p>}
    </>
  );
}
