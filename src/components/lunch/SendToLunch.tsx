"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { accountFetch } from "@/lib/account-fetch";
import { useT } from "@/lib/i18n";
import type { Lunch } from "@/lib/lunch";
import { useCart } from "@/lib/store/cart";
import { useLunch, type ActiveLunch } from "@/lib/store/lunch";
import { useUser } from "@/lib/store/user";

const OVER = ["lunch_ordered", "lunch_cancelled", "lunch_not_found"];

/** In place of "Proceed to checkout": sends the cart to the group lunch as this person's dishes. */
export function SendToLunch({ lunch }: { lunch: ActiveLunch }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send() {
    if (!useUser.getState().user) return useUser.getState().setLoginOpen(true);
    setBusy(true);
    const r = await accountFetch<{ lunch: Lunch }>(`/api/lunch/${lunch.code}/picks`, { method: "PUT", body: { items: useCart.getState().items, name: lunch.name } });
    setBusy(false);
    const toLunch = () => {
      useCart.getState().setOpen(false);
      router.push(`/lunch?code=${lunch.code}`);
    };
    if (r.ok) {
      useCart.getState().clear();
      useLunch.getState().setActive(null);
      return toLunch();
    }
    if (r.status === 401) {
      useUser.getState().forget();
      return useUser.getState().setLoginOpen(true);
    }
    if (OVER.includes(r.code)) useLunch.getState().setActive(null);
    if (r.code === "name_needed" || OVER.includes(r.code)) return toLunch(); // the lunch page asks for it, or says what happened
    setError(r.error);
  }
  return (
    <div>
      {error && <p role="alert" className="mb-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">{t(error)}</p>}
      <button type="button" onClick={() => void send()} disabled={busy} className="w-full rounded-xl bg-kart-green px-4 py-3.5 text-base font-bold text-white hover:bg-kart-green-dark disabled:opacity-60">
        🍱 {lunch.mine || !lunch.by ? t("Add my dishes to the lunch") : t("Add my dishes to {name}'s lunch", { name: lunch.by })}
      </button>
      <button type="button" onClick={() => useLunch.getState().setActive(null)} className="mt-1 min-h-10 w-full text-sm font-bold text-kart-muted underline">
        {t("Order on my own instead")}
      </button>
    </div>
  );
}
