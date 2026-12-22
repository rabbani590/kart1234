import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { Kit } from "@/lib/types";
import { Emoji, Txt } from "./ui";

export function KitCard({ kit, width }: { kit: Kit; width?: number }) {
  const t = useT();
  return (
    <Pressable onPress={() => router.push(`/recipe/${kit.slug}`)} accessibilityRole="button"
      style={({ pressed }) => [{ backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, overflow: "hidden", opacity: pressed ? 0.8 : 1 }, width ? { width } : { flex: 1 }]}>
      <View style={{ height: 88, backgroundColor: "#FFF4E3", alignItems: "center", justifyContent: "center" }}><Emoji size={48}>{kit.icon}</Emoji></View>
      <View style={{ padding: 10, gap: 3 }}>
        <Txt size={13.5} bold numberOfLines={2} style={{ minHeight: 36 }}>{t(kit.name)}</Txt>
        <Txt size={11.5} color={C.muted}>{kit.veg ? "🟢" : "🔴"} {kit.minutes ? `${t("{n} min", { n: kit.minutes })} · ` : ""}{t("{n} items", { n: kit.lines.length })}</Txt>
      </View>
    </Pressable>
  );
}
