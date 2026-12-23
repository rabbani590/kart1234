"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { refreshMoney } from "@/lib/account-sync";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Order } from "@/lib/orders";
import { fetchPayment, takeReceipt, type OnlinePayment } from "@/lib/pay-online";
import { useCart } from "@/lib/store/cart";
import { useCheckout } from "@/lib/store/checkout";
import { useOrders } from "@/lib/store/orders";
import { useTogether } from "@/lib/store/together";
import { useUser } from "@/lib/store/user";

type Cashfree = (o: { mode: "production" | "sandbox" }) => { checkout: (o: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<{ error?: { message?: string } } | undefined> };
const SDK = "https://sdk.cashfree.com/js/v3/cashfree.js";

function loadCashfree(): Promise<Cashfree> {
  const w = window as unknown as { Cashfree?: Cashfree };
  return new Promise((resolve, reject) => {
    if (w.Cashfree) return resolve(w.Cashfree);
    const s = document.createElement("script");
    s.src = SDK;
    s.onload = () => (w.Cashfree ? resolve(w.Cashfree) : reject(new Error("no Cashfree")));
    s.onerror = () => {
      s.remove(); // so that trying again loads it again
      reject(new Error("Cashfree didn't load"));
    };
    document.head.append(s);
  });
}

const LOOK_EVERY_MS = 3000;
const LOOKS = 6; // banks usually answer within seconds; after that the shopper decides

export function PayView({ id, back }: { id: string; back: boolean }) {
  const t = useT();
  const router = useRouter();
  const [p, setP] = useState<OnlinePayment | null>(null);
  const [error, setError] = useState("");
  const [looking, setLooking] = useState(true);
  const started = useRef(false);

  const finish = useCallback(
    async (x: OnlinePayment) => {
      const receipt = x.status === "done" || x.status === "wallet" ? takeReceipt(id) : null;
      if (receipt) await useCart.persist.rehydrate();
      if (x.status === "done" && x.orderId && receipt) {
        const r = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(x.orderId)}`);
        if (r.ok) useOrders.getState().mergeServerOrders([r.data.order]);
        await useCheckout.persist.rehydrate();
        useCheckout.getState().recordOrder({ ...receipt, id: x.orderId });
        useCart.getState().clear();
        if (r.ok && r.data.order.together) useTogether.getState().setCode(null);
        void refreshMoney();
        router.replace(`/order/${x.orderId}/placed`);
        return;
      }
      if (x.status === "done" || x.status === "wallet") {
        await useUser.persist.rehydrate();
        if (useUser.getState().user) void refreshMoney();
      }
      setP(x);
      setLooking(false);
    },
    [id, router],
  );

  const pay = useCallback(
    async (x: OnlinePayment) => {
      setError("");
      setLooking(true);
      try {
        const cashfree = (await loadCashfree())({ mode: x.test ? "sandbox" : "production" });
        const r = await cashfree.checkout({ paymentSessionId: x.sessionId!, redirectTarget: "_self" });
        if (r?.error) throw new Error(r.error.message);
      } catch {
        setError("The payment page didn't open. Check your internet and try again.");
        setLooking(false);
      }
    },
    [],
  );

  const look = useCallback(
    async (times: number) => {
      setError("");
      setLooking(true);
      for (let i = 1; ; i++) {
        const r = await fetchPayment(id);
        if (r.ok) {
          const x = r.data.payment;
          setP(x);
          if (x.status !== "pending" && x.status !== "paid") return finish(x);
          if (times === 1 && x.status === "pending" && x.sessionId) return pay(x); // first visit: on to the payment page
        } else if (r.status === 404 || i >= times) {
          setError(r.error);
          return setLooking(false);
        }
        if (i >= times) return setLooking(false);
        await new Promise((done) => setTimeout(done, LOOK_EVERY_MS));
      }
    },
    [id, finish, pay],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
     
    void look(back ? LOOKS : 1);
  }, [look, back]);

  if (looking) {
    return (
      <Box icon={<div className="mx-auto h-14 w-14 animate-spin rounded-full border-4 border-kart-mint border-t-kart-green" />} title={t(back ? "Checking your payment" : "Opening the payment page")}>
        <p>{t("Please don't close this page.")}</p>
      </Box>
    );
  }
  if (!p) {
    return (
      <Box icon="🔎" title={t(error || "Payment not found.")}>
        <Btn onClick={() => void look(back ? LOOKS : 1)}>{t("Try again")}</Btn>
        <Home />
      </Box>
    );
  }

  if (p.status === "done") {
    const to = p.purpose === "order" ? `/order/${p.orderId}` : p.purpose === "wallet" ? "/wallet" : "/account/khata";
    return (
      <Box icon="✅" title={t("{amount} paid. Thank you!", { amount: rupee(p.amount) })}>
        {p.orderId && <p>{t("Order #{id} is placed.", { id: p.orderId })}</p>}
        <p>{t("If you came from the Pakkinti Basket app, you can go back to it now.")}</p>
        <Go href={to}>{t(p.purpose === "order" ? "Track order" : p.purpose === "wallet" ? "Pakkinti Wallet" : "Khata")}</Go>
      </Box>
    );
  }
  if (p.status === "wallet") {
    return (
      <Box icon="👛" title={t("Your order couldn't be placed")}>
        <p>{t(p.message ?? "")}</p>
        <p className="font-semibold text-kart-ink">{t("Your {amount} is safe in your Pakkinti Wallet. Use it for your next order.", { amount: rupee(p.amount) })}</p>
        <Go href="/cart">{t("Back to cart")}</Go>
      </Box>
    );
  }
  if (p.status === "failed") {
    return (
      <Box icon="⌛" title={t("This payment was not completed")}>
        <p>{t("No order was placed. If money left your account, your bank or we will return it.")}</p>
        <Go href={p.purpose === "order" ? "/checkout" : p.purpose === "wallet" ? "/wallet" : "/account/khata"}>{t("Start again")}</Go>
      </Box>
    );
  }
  return (
    <Box icon="📲" title={t("Not paid yet: {amount}", { amount: rupee(p.amount) })}>
      {error && <p role="alert" className="font-semibold text-red-700">{t(error)}</p>}
      <p>{t("If you have already paid, wait a moment and tap Check again. Don't pay twice.")}</p>
      <Btn onClick={() => void look(LOOKS)}>{t("Check again")}</Btn>
      {p.status === "pending" && (
        <button type="button" onClick={() => void pay(p)} className="block w-full rounded-xl border-[1.5px] border-kart-green px-5 py-3.5 font-bold text-kart-green hover:bg-kart-mint">
          {t("Pay {amount}", { amount: rupee(p.amount) })}
        </button>
      )}
      {p.purpose === "order" && <Link href="/checkout" className="block py-2 font-semibold text-kart-green">{t("Choose another way to pay")}</Link>}
    </Box>
  );
}

function Box({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto my-10 max-w-md rounded-3xl border border-kart-line p-6 text-center">
      <div className="text-5xl">{icon}</div>
      <h1 className="mt-4 text-xl font-extrabold">{title}</h1>
      <div className="mt-2 flex flex-col gap-3 text-kart-muted">{children}</div>
    </div>
  );
}

const main = "block w-full rounded-xl bg-kart-green px-5 py-3.5 font-bold text-white hover:bg-kart-green-dark";
const Btn = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <button type="button" onClick={onClick} className={main}>{children}</button>;
const Go = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className={main}>{children}</Link>;
function Home() {
  const t = useT();
  return <Link href="/" className="py-2 font-semibold text-kart-green">{t("Go to home")}</Link>;
}
