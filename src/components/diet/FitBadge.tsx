"use client";

import { fitsAll, NEEDS, proteinPer10, type Fit, type FoodItem, type Need } from "@/lib/nutrition";
import { useT } from "@/lib/i18n";
import { useNeeds } from "@/lib/store/diet";

export const FIT_LOOK: Record<Fit, { mark: string; label: string; cls: string }> = {
  yes: { mark: "✓", label: "Fits", cls: "bg-kart-mint text-kart-green-dark" },
  no: { mark: "✕", label: "Doesn't fit", cls: "bg-red-50 text-red-700" },
  unknown: { mark: "?", label: "Not known", cls: "bg-kart-offwhite text-kart-muted" },
};

export const needLabel = (n: Need) => NEEDS.find((x) => x.id === n)!.label;

/** Whether an item (ours, a shop's or a dish) fits this shopper's food needs. Nothing when they have none. */
export function FitBadge({ item, className = "" }: { item: FoodItem; className?: string }) {
  const needs = useNeeds();
  const t = useT();
  if (!needs.length) return null;
  const { fit, no, unknown } = fitsAll(needs, item);
  const about = fit === "yes" ? needs : fit === "no" ? no : unknown;
  const look = FIT_LOOK[fit];
  return (
    <span className={`inline-block self-start rounded-md px-1.5 py-0.5 text-[11px] leading-tight font-bold ${look.cls} ${className}`}>
      {look.mark} {fit !== "yes" && `${t(look.label)}: `}
      {about.map((n) => t(needLabel(n))).join(", ")}
    </span>
  );
}

/** "12 g protein for ₹10", or that it isn't known. */
export function ProteinLine({ p }: { p: FoodItem & { price: number } }) {
  const t = useT();
  const g = proteinPer10(p);
  return (
    <p className={`mt-1 text-xs font-bold ${g === null ? "text-kart-muted" : "text-kart-green-dark"}`}>
      {g === null ? t("Protein not known") : `💪 ${t("{n} g protein for ₹10", { n: g.toFixed(1) })}`}
    </p>
  );
}
