// The big tile of the picture shop and Kids corner.
import { Pressable, View } from "react-native";
import { MAX_QTY, useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { say } from "@/lib/speech";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { Emoji, Icon, Txt } from "./ui";

export const card = { flex: 1, maxWidth: "48.5%", backgroundColor: C.white, borderRadius: 24, borderWidth: 2, borderColor: C.line, padding: 10, gap: 4, alignItems: "center" } as const;
export const picture = { width: "100%", aspectRatio: 1, borderRadius: 16, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" } as const;

/** One product as a big picture: tap it to hear the name and price. */
export function Picture({ p, size }: { p: Product; size: number }) {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const qty = useCart((s) => s.items[p.id] ?? 0);
  const setQty = useCart((s) => s.setQty);
  const big = { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" } as const;
  const spoken = lang === "te" ? `${t(p.name)}, ${unit(p.unit)}, ${p.price} రూపాయలు` : `${p.name}, ${p.unit}, ${p.price} rupees`;
  return (
    <View style={[card, qty > 0 && { borderColor: C.green }]}>
      <Pressable onPress={() => void say(spoken, lang === "te" ? "te-IN" : "en-IN")} accessibilityRole="button" accessibilityLabel={`${spoken}. ${t("Tap to hear")}`} style={picture}>
        <Emoji size={size}>{p.icon}</Emoji>
        <View style={{ position: "absolute", top: 7, right: 7, backgroundColor: C.white, borderRadius: 99, padding: 6 }}><Icon name="volume-high" size={19} color={C.greenDark} /></View>
      </Pressable>
      <Txt size={15} bold center numberOfLines={2}>{t(p.name)}</Txt>
      <Txt size={24} heavy>{rupee(p.price)}</Txt>
      <Txt size={13} color={C.muted}>{unit(p.unit)}</Txt>
      {qty ? (
        <View style={[big, { width: "100%", flexDirection: "row", backgroundColor: C.green }]}>
          <Pressable onPress={() => setQty(p.id, qty - 1)} style={[big, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={t("One less")}><Icon name="remove" size={28} color={C.white} /></Pressable>
          <Txt size={24} heavy color={C.white}>{qty}</Txt>
          <Pressable onPress={() => setQty(p.id, qty + 1)} disabled={qty >= Math.min(MAX_QTY, p.stock)} style={[big, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={t("One more")}><Icon name="add" size={28} color={C.white} /></Pressable>
        </View>
      ) : !p.inStock ? (
        <View style={[big, { width: "100%", backgroundColor: C.offwhite }]}><Txt bold center color={C.muted}>{t("Sold out for now")}</Txt></View>
      ) : (
        <Pressable onPress={() => setQty(p.id, 1)} accessibilityRole="button" accessibilityLabel={`${t("Add to cart")}: ${t(p.name)}`} style={({ pressed }) => [big, { width: "100%", borderWidth: 2, borderColor: C.green, backgroundColor: pressed ? C.mint : C.white }]}>
          <Icon name="add" size={32} color={C.green} />
        </Pressable>
      )}
    </View>
  );
}
