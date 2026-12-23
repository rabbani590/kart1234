"use client";

// On the product page: what the packet says, what isn't known, and how it goes with the
// shopper's food needs. Only facts the store typed in; nothing is worked out or guessed.
import Link from "next/link";
import { productById } from "@/lib/api";
import { fits, hasFacts, LOW_SODIUM_MG, LOW_SUGAR_G, NOT_MEDICAL, NUTRIENTS, PER_LABEL, per100, proteinPer10, type Diet, type FoodFacts, type FoodItem, type Need } from "@/lib/nutrition";
import { useT } from "@/lib/i18n";
import { isFood } from "@/lib/is-food";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { useNeeds } from "@/lib/store/diet";
import type { Product } from "@/lib/types";
import { FIT_LOOK, needLabel } from "./FitBadge";
import { SwapIdeas } from "./SwapIdeas";

const DIET_LABEL: Record<Diet, string> = { vegan: "Vegan", veg: "Vegetarian", egg: "Contains egg", nonveg: "Non-vegetarian" };
const PEANUT_LABEL: Record<NonNullable<FoodFacts["peanuts"]>, string> = { contains: "Contains peanuts", may: "May contain peanuts", none: "Packet names no peanuts" };
const num = (n: number) => String(Math.round(n * 10) / 10);

/** Why an item does or doesn't fit, in the packet's own numbers. */
function Why({ need, item }: { need: Need; item: FoodItem }) {
  const t = useT();
  if (need !== "low-sugar" && need !== "low-salt") return null;
  const sugar = need === "low-sugar";
  const x = per100(item, sugar ? "sugar" : "sodium");
  if (!x) return null;
  return (
    <span className="block text-xs font-normal text-kart-muted">
      {t(sugar ? "{n} g sugar {per}. Low means {max} g or less." : "{n} mg sodium {per}. Low means {max} mg or less.", {
        n: num(x.value),
        per: t(PER_LABEL[x.of]),
        max: sugar ? LOW_SUGAR_G[x.of] : LOW_SODIUM_MG,
      })}
    </span>
  );
}

export function PacketFacts({ product }: { product: Product }) {
  const v = useCatalogVersion();
  const needs = useNeeds();
  const t = useT();
  const p = (v && productById(product.id)) || product;
  if (!isFood(p)) return null;
  const n = p.nutrition;
  const protein = proteinPer10(p);
  const food = p.food;
  const facts = [
    ...(food?.diet ? [t(DIET_LABEL[food.diet])] : []),
    ...(food?.jain === undefined ? [] : [t(food.jain ? "Jain" : "Not Jain")]),
    ...(food?.peanuts ? [t(PEANUT_LABEL[food.peanuts])] : []),
  ];
  return (
    <section className="mt-6 rounded-2xl border border-kart-line p-4">
      <h2 className="font-bold">{t("Facts from the packet")}</h2>
      {!hasFacts(p) && <p className="mt-1 text-sm text-kart-muted">{t("Not known yet. Please read the packet when it comes.")}</p>}
      {facts.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {facts.map((f) => (
            <li key={f} className="rounded-full bg-kart-offwhite px-2.5 py-1 text-[13px] font-semibold">{f}</li>
          ))}
        </ul>
      )}
      {n && (
        <table className="mt-3 w-full text-sm">
          <caption className="pb-1 text-left text-xs text-kart-muted">{t(PER_LABEL[n.per])}</caption>
          <tbody className="divide-y divide-kart-line">
            {NUTRIENTS.map((x) => (
              <tr key={x.key}>
                <th scope="row" className="py-1.5 text-left font-normal text-kart-muted">{t(x.label)}</th>
                <td className={`text-right ${n[x.key] === undefined ? "text-kart-muted" : "font-semibold"}`}>{n[x.key] === undefined ? t("Not known") : `${n[x.key]} ${x.unit}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!!protein && <p className="mt-2 text-sm font-bold text-kart-green-dark">💪 {t("{n} g protein for ₹10", { n: protein.toFixed(1) })}</p>}

      {needs.length > 0 && (
        <div className="mt-4 border-t border-kart-line pt-3">
          <h3 className="text-sm font-bold">{t("Your food needs")}</h3>
          <ul className="mt-2 grid gap-2">
            {needs.map((need) => {
              const look = FIT_LOOK[fits(need, p)];
              return (
                <li key={need} className="flex items-start justify-between gap-3 text-sm font-semibold">
                  <span>
                    {t(needLabel(need))}
                    <Why need={need} item={p} />
                  </span>
                  <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${look.cls}`}>{look.mark} {t(look.label)}</span>
                </li>
              );
            })}
          </ul>
          {needs.includes("low-sugar") && <p className="mt-2 text-xs text-kart-muted">{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</p>}
        </div>
      )}
      <p className="mt-3 text-xs text-kart-muted">
        {t("Typed in by the store from the packet. The maker can change a recipe, so read the packet before you eat.")} {t(NOT_MEDICAL)}
      </p>
      {!needs.length && <Link href="/diet" className="mt-2 inline-block text-sm font-bold text-kart-green">{t("Set your food needs")} ›</Link>}
      <SwapIdeas products={[p]} />
    </section>
  );
}
