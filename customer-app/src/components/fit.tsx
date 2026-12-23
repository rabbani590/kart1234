// Whether an item fits the customer's food needs, and how much protein ₹10 buys.
import { View } from "react-native";
import { useDiet } from "@/lib/diet";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { fitsAll, NEEDS, proteinPer10, type Fit, type FoodItem, type Need } from "@/lib/website";
import { Txt } from "./ui";

export const FIT_LOOK: Record<Fit, { mark: string; label: string; bg: string; fg: string }> = {
  yes: { mark: "✓", label: "Fits", bg: C.mint, fg: C.greenDark },
  no: { mark: "✕", label: "Doesn't fit", bg: C.redSoft, fg: C.red },
  unknown: { mark: "?", label: "Not known", bg: C.offwhite, fg: C.muted },
};
export const needLabel = (n: Need) => NEEDS.find((x) => x.id === n)!.label;

/** Nothing for customers without food needs. */
export function FitBadge({ item }: { item: FoodItem }) {
  const t = useT();
  const needs = useDiet((s) => s.needs);
  if (!needs.length) return null;
  const { fit, no, unknown } = fitsAll(needs, item);
  const about = fit === "yes" ? needs : fit === "no" ? no : unknown;
  const look = FIT_LOOK[fit];
  return (
    <View style={{ alignSelf: "flex-start", marginTop: 5, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 3, backgroundColor: look.bg }}>
      <Txt size={11} bold color={look.fg}>{look.mark} {fit !== "yes" ? `${t(look.label)}: ` : ""}{about.map((n) => t(needLabel(n))).join(", ")}</Txt>
    </View>
  );
}

export function ProteinLine({ p }: { p: FoodItem & { price: number } }) {
  const t = useT();
  const g = proteinPer10(p);
  return <Txt size={12} bold color={g === null ? C.muted : C.greenDark} style={{ marginTop: 4 }}>{g === null ? t("Protein not known") : `💪 ${t("{n} g protein for ₹10", { n: g.toFixed(1) })}`}</Txt>;
}
