"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/store/cart";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { useRegularList, useRegularListHydrated } from "@/lib/store/regular-list";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { itemsOfOrder, lastOrder, linesOf, totalOf } from "@/lib/easy";
import { rupee } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";

const DAY = 86_400_000;

function Icons({ icons }: { icons: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden>
      {icons.slice(0, 7).map((icon, i) => (
        <span key={i} className="grid size-11 place-items-center rounded-xl bg-white text-2xl shadow-kart">{icon}</span>
      ))}
      {icons.length > 7 && <span className="grid size-11 place-items-center rounded-xl bg-white text-sm font-bold text-kart-muted">+{icons.length - 7}</span>}
    </div>
  );
}

// Home screen: "Same as last week?" (the last order again in one tap) and the
// saved monthly list. Shows nothing until the phone's saved orders have loaded.
export function HomeQuick() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  useCatalogVersion();
  const ordersReady = useOrdersHydrated();
  const listReady = useRegularListHydrated();
  const orders = useOrders((s) => s.orders);
  const list = useRegularList((s) => s.items);
  const markAdded = useRegularList((s) => s.markAdded);
  const addMany = useCart((s) => s.addMany);
  const now = useNow();
  const [done, setDone] = useState<"last" | "list" | null>(null);

  const last = ordersReady ? lastOrder(orders) : undefined;
  const lastLines = last ? linesOf(itemsOfOrder(last)) : [];
  const listLines = listReady ? linesOf(list) : [];
  if (!lastLines.length && !listLines.length) return null;

  const days = last && now ? Math.floor((now - last.placedAt) / DAY) : 0;
  const title = days < 3 ? "Order the same again?" : days <= 10 ? "Same as last week?" : "Same as last time?";
  const when = last
    ? new Date(last.placedAt).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })
    : "";

  const added = (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <span className="font-bold text-kart-green-dark">✓ {t("Added to cart")}</span>
      <Link href="/cart" className="rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
        {t("View cart")} ›
      </Link>
    </div>
  );

  return (
    <div className={`mt-5 grid gap-3 ${lastLines.length && listLines.length ? "md:grid-cols-2" : ""}`}>
      {lastLines.length > 0 && (
        <section className="rounded-3xl border-2 border-kart-green/30 bg-kart-mint p-4">
          <h2 className="text-xl font-extrabold tracking-tight text-kart-green-deep">🔁 {t(title)}</h2>
          <p className="mb-3 text-[15px] text-kart-muted">
            {t("Your order on {date}: {n} items", { date: when, n: lastLines.length })}
          </p>
          <Icons icons={lastLines.map((l) => l.p.icon)} />
          {done === "last" ? (
            added
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  addMany(Object.fromEntries(lastLines.map((l) => [l.p.id, l.qty])));
                  setDone("last");
                }}
                className="flex-auto rounded-xl bg-kart-green px-4 py-3.5 text-base whitespace-nowrap sm:px-5 sm:text-lg font-extrabold text-white hover:bg-kart-green-dark sm:flex-none"
              >
                {t("Yes, add all · {amount}", { amount: rupee(totalOf(lastLines)) })}
              </button>
              <Link href={`/account/orders/${last!.id}`} className="rounded-xl px-3 py-3 font-semibold text-kart-green-dark hover:bg-white">
                {t("See items")}
              </Link>
            </div>
          )}
        </section>
      )}

      {listLines.length > 0 && (
        <section className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-4">
          <h2 className="text-xl font-extrabold tracking-tight">🗒️ {t("My regular list")}</h2>
          <p className="mb-3 text-[15px] text-kart-muted">{t("{n} items you buy every month", { n: listLines.length })}</p>
          <Icons icons={listLines.map((l) => l.p.icon)} />
          {done === "list" ? (
            added
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  addMany(Object.fromEntries(listLines.map((l) => [l.p.id, l.qty])));
                  markAdded();
                  setDone("list");
                }}
                className="flex-auto rounded-xl bg-kart-green px-4 py-3.5 text-base whitespace-nowrap sm:px-5 sm:text-lg font-extrabold text-white hover:bg-kart-green-dark sm:flex-none"
              >
                {t("Add all · {amount}", { amount: rupee(totalOf(listLines)) })}
              </button>
              <Link href="/regular-list" className="rounded-xl px-3 py-3 font-semibold text-kart-green-dark hover:bg-white">
                {t("Change list")}
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
