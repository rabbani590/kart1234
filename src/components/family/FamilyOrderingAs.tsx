"use client";

import Link from "next/link";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { monthSpend, useFamily, useFamilyHydrated } from "@/lib/store/family";
import { useNow, useOrders } from "@/lib/store/orders";

/** Who in the family is placing this order, and whether it fits their monthly limit. */
export function useFamilyBuyer() {
  const ready = useFamilyHydrated();
  const f = useFamily();
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const t = useT();
  const member = ready && f.name ? (f.members.find((m) => m.id === f.meId) ?? null) : null;
  const spent = member && now ? monthSpend(orders, member.id, now) : 0;
  const overLimit = (grand: number): string | null =>
    member?.limit && spent + grand > member.limit
      ? t("{name} can spend {limit} a month on the family account. {left} is left.", {
          name: member.name,
          limit: rupee(member.limit),
          left: rupee(Math.max(0, member.limit - spent)),
        })
      : null;
  return { ready, family: f, member, spent, overLimit };
}

export function FamilyOrderingAs({ grand }: { grand: number }) {
  const t = useT();
  const { family, member, spent, overLimit } = useFamilyBuyer();
  if (!family.name || !member) return null;
  const warn = overLimit(grand);
  return (
    <section className="rounded-3xl bg-white p-4 shadow-kart sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">👨‍👩‍👧 {t("Ordering for {family}", { family: family.name })}</h2>
        <Link href="/account/family" className="shrink-0 text-sm font-semibold text-kart-green">{t("Manage")}</Link>
      </div>
      <p className="mt-0.5 text-sm text-kart-muted">{t("Who is placing this order?")}</p>
      <div role="radiogroup" aria-label={t("Who is placing this order?")} className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">
        {family.members.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={m.id === member.id}
            onClick={() => family.setMe(m.id)}
            className={`shrink-0 rounded-full border-[1.5px] px-3.5 py-2 text-sm font-bold ${
              m.id === member.id ? "border-kart-green bg-kart-mint text-kart-green-deep" : "border-kart-line"
            }`}
          >
            {m.name} <span className="font-normal text-kart-muted">· {t(m.relation)}</span>
          </button>
        ))}
      </div>
      {member.limit ? (
        <p className={`mt-2 text-[13px] ${warn ? "font-semibold text-red-600" : "text-kart-muted"}`}>
          {warn ?? t("{name} has spent {spent} of {limit} this month.", { name: member.name, spent: rupee(spent), limit: rupee(member.limit) })}
        </p>
      ) : null}
    </section>
  );
}
