// "Or order it ready-made": a recipe's dish from restaurants that deliver here. Nothing shows when none has it.
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useArea } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Dish } from "@/lib/types";
import { Pic } from "./shops";
import { Card, Txt } from "./ui";
import { VegMark } from "./veg-mark";

export function ReadyMade({ slug }: { slug: string }) {
  const t = useT();
  const areaId = useArea()?.id;
  const key = `${slug}|${areaId}`;
  const [found, setFound] = useState<{ key: string; dishes: Dish[] } | null>(null);
  useEffect(() => {
    if (!areaId) return;
    let stale = false;
    void api<{ dishes: Dish[] }>(`/api/recipes/${slug}/dishes?areaId=${encodeURIComponent(areaId)}`).then((r) => {
      if (!stale && r.ok) setFound({ key, dishes: r.data.dishes });
    });
    return () => {
      stale = true;
    };
  }, [slug, areaId, key]);
  const dishes = found?.key === key ? found.dishes : [];
  if (!dishes.length) return null;
  return (
    <Card style={{ gap: 4 }}>
      <Txt size={16} heavy>🛵 {t("No time to cook? Order it ready-made")}</Txt>
      {dishes.slice(0, 4).map((d) => (
        <Pressable key={d.id} onPress={() => router.push(`/shop/${d.shop.id}`)} accessibilityRole="button" accessibilityLabel={`${t(d.name)}, ${d.shop.name}`}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 }}>
          <Pic photo={d.photo} icon={d.icon} size={44} radius={12} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
              {d.veg !== undefined && <VegMark veg={d.veg} />}
              <Txt bold style={{ flex: 1 }}>{t(d.name)}</Txt>
            </View>
            <Txt size={12} color={C.muted}>{d.shop.name} · {d.shop.open ? t("{n} min", { n: d.shop.etaMinutes }) : t("Closed now")}</Txt>
          </View>
          <Txt bold>{d.from ? t("from {price}", { price: rupee(d.price) }) : rupee(d.price)}</Txt>
        </Pressable>
      ))}
    </Card>
  );
}
