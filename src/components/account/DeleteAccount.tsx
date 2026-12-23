"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GhostButton, Loading, PrimaryButton } from "@/components/account/ui";
import { fetchMe } from "@/lib/auth";
import { apiFetch, type ApiResult } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useUser } from "@/lib/store/user";

// What this browser remembers about the customer. Language, Lite mode and the store
// team's own data (admin, packer) stay.
const LOCAL_KEYS = [
  "account", "ai-chat", "cart", "checkout", "diet", "family", "khata", "khata-book", "location", "meal-plan", "notifications",
  "notify-requests", "orders", "recent-searches", "recently-viewed", "regular-list", "user", "wallet", "wallet-server", "wishlist",
];

type Refusal = Extract<ApiResult<unknown>, { ok: false }>;
// Where the customer can sort out what is stopping the deletion.
const FIX: Record<string, { href: string; label: string }> = {
  open_orders: { href: "/account/orders", label: "See my orders" },
  khata_due: { href: "/account/khata", label: "Pay my khata" },
};

export function DeleteAccount() {
  const done = useSearchParams().get("done") === "1";
  const t = useT();
  const user = useUser((s) => s.user);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const [phone, setPhone] = useState<string | null>(); // undefined = still asking the server
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  // The server decides whose account this is, not what the browser remembers.
  useEffect(() => {
    if (done) return;
    let stale = false;
    fetchMe().then((me) => !stale && setPhone(me?.phone ?? null));
    return () => {
      stale = true;
    };
  }, [done, user?.phone]);

  if (done) {
    return (
      <div role="status" className="rounded-3xl bg-kart-mint p-6 text-center">
        <div className="text-4xl" aria-hidden>✅</div>
        <h2 className="mt-2 text-xl font-bold">{t("Your account is deleted")}</h2>
        <p className="mt-1 text-kart-muted">{t("Thank you for shopping with Pakkinti Basket. You can sign up again any time with the same number.")}</p>
        <Link href="/" className="mt-4 inline-block font-bold text-kart-green-dark hover:underline">{t("Go to the home page")}</Link>
      </div>
    );
  }
  if (phone === undefined) return <Loading />;
  if (phone === null) {
    return (
      <div className="rounded-3xl border border-kart-line p-5">
        <p>{t("Log in with the mobile number of the account you want to delete. We send a code to check it is yours.")}</p>
        <PrimaryButton type="button" onClick={() => setLoginOpen(true)} className="mt-4 w-full sm:w-auto">{t("Log in to continue")}</PrimaryButton>
      </div>
    );
  }

  const remove = async (forfeitWallet: boolean) => {
    setBusy(true);
    setRefusal(null);
    const r = await apiFetch(`/api/me?confirm=true${forfeitWallet ? "&forfeitWallet=true" : ""}`, { method: "DELETE" });
    if (r.ok) {
      for (const k of LOCAL_KEYS) localStorage.removeItem(`kart-${k}`);
      window.location.replace("/delete-account?done=1"); // a full load, so nothing stays in memory
      return;
    }
    setBusy(false);
    if (r.status === 401) setPhone(null);
    else setRefusal(r);
  };

  const walletMoney = refusal?.code === "wallet_balance" ? Number(refusal.extra?.balance) : 0;
  const fix = refusal && FIX[refusal.code];
  const danger = "w-full rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50 sm:w-auto";

  return (
    <div className="rounded-3xl border border-kart-line p-5">
      <p>
        {t("Account to delete:")} <strong>+91 {phone}</strong>
      </p>
      {walletMoney ? (
        <div role="alert" className="mt-4 rounded-2xl bg-red-50 p-4">
          <p className="font-semibold">{t("You have {amount} in your Pakkinti wallet. It will be lost if you delete the account.", { amount: rupee(walletMoney) })}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busy} onClick={() => remove(true)} className={danger}>
              {t("Delete and lose {amount}", { amount: rupee(walletMoney) })}
            </button>
            <GhostButton type="button" onClick={() => setRefusal(null)} className="py-3">{t("Keep my account")}</GhostButton>
          </div>
        </div>
      ) : (
        <>
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-red-600" />
            <span>{t("I understand that this can't be undone.")}</span>
          </label>
          {refusal && (
            <div role="alert" className="mt-4 rounded-2xl bg-red-50 p-4">
              <p className="font-semibold">{t(refusal.error)}</p>
              {fix && <Link href={fix.href} className="mt-2 inline-block font-bold text-kart-green-dark hover:underline">{t(fix.label)}</Link>}
            </div>
          )}
          <button type="button" disabled={!agreed || busy} onClick={() => remove(false)} className={`mt-4 ${danger}`}>
            {t(busy ? "Deleting…" : "Delete my account")}
          </button>
        </>
      )}
    </div>
  );
}
