"use client";

import { useState, type FormEvent } from "react";
import { PrimaryButton } from "@/components/account/ui";
import { accountFetch } from "@/lib/account-fetch";
import { useT } from "@/lib/i18n";
import { rupee } from "@/lib/format";
import { useUser } from "@/lib/store/user";
import { useGym, useGymStore, type MyGym } from "./useGym";

/** Members of a partner gym type its code once. Not there while no gym offer is on. */
export function GymCode() {
  const t = useT();
  const g = useGym();
  const phone = useUser((s) => s.user?.phone ?? null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!g || (!g.on && !g.gym)) return null;
  const call = async (method: string, body?: object) => {
    setBusy(true);
    const r = await accountFetch<MyGym>("/api/me/gym", { method, body });
    setBusy(false);
    setError(r.ok ? "" : r.error);
    if (r.ok) useGymStore.setState({ phone, data: r.data });
  };
  const box = "rounded-3xl border border-kart-line bg-white p-5";
  if (g.gym) {
    return (
      <section className={box}>
        <h2 className="font-extrabold">🏋️ {g.gym.name}</h2>
        {g.price ? (
          <p className="mt-1 text-sm text-kart-green-dark">
            <b>{t("Your group price: {n}% off, up to {max} on each order.", { n: g.price.value, max: rupee(g.price.maxDiscount ?? 0) })}</b>{" "}
            {g.price.minOrder > 0 && t("For orders of {amount} or more.", { amount: rupee(g.price.minOrder) })} {t("It comes off at checkout by itself, on our own products. A coupon takes its place.")}
          </p>
        ) : (
          <p className="mt-1 text-sm text-kart-muted">{t("Your gym's group price is not running now.")}</p>
        )}
        <button type="button" disabled={busy} onClick={() => void call("DELETE")} className="mt-2 text-sm font-bold text-kart-muted underline">{t("Leave this gym")}</button>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{t(error)}</p>}
      </section>
    );
  }
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void call("POST", { code }); }} className={box}>
      <h2 className="font-extrabold">🏋️ {t("Do you go to a gym?")}</h2>
      <p className="text-sm text-kart-muted">{t("If your gym is our partner, type its code once and get the group price on your orders.")}</p>
      <div className="mt-3 flex max-w-md gap-2">
        <input
          required
          aria-label={t("Gym code")}
          placeholder={t("Gym code")}
          autoComplete="off"
          maxLength={15}
          value={code}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }}
          className="h-12 w-0 min-w-0 flex-1 rounded-xl border border-kart-line px-3.5 text-base font-bold tracking-widest outline-none placeholder:font-normal placeholder:tracking-normal focus:border-kart-green"
        />
        <PrimaryButton type="submit" disabled={busy}>{t("Use code")}</PrimaryButton>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{t(error)}</p>}
    </form>
  );
}
