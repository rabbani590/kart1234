import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { FestivalHero, Hero, KitRow, kitsOf, Soon, useFestivalWhen } from "@/components/local";
import { CartBar, ProductRow } from "@/components/product";
import { Btn, Emoji, Empty, Page, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { productForGroup, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { festivalCalendar, festivalDateLabel } from "@/lib/website";

/** Every festival still to come this year, with its kits and pooja items. */
export default function Festivals() {
  const { f } = useLocalSearchParams<{ f?: string }>();
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { left } = useFestivalWhen();
  const { groups } = useProducts();
  const [picked, setPicked] = useState(f);
  const [list] = useState(() => festivalCalendar(Date.now()));
  const chosen = list.find((s) => s.festival.id === picked) ?? list[0];
  const products = useMemo(() => (chosen?.festival.groups ?? []).map((g) => productForGroup(groups, g)).filter((p): p is Product => !!p), [chosen, groups]);

  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Festivals")} pad={0}>
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <Hero icon="🎉" title={t("Festival calendar")} text={t("Every festival's kit and pooja items, ready a few weeks before the day.")} tint={["#FEF3C7", C.mint]} />
        </View>
        {!chosen ? <Empty icon="📅" title={t("No more festivals listed this year. Next year's dates come soon.")} /> : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
              {list.map((s) => {
                const on = s === chosen;
                return (
                  <Pressable key={s.festival.id} onPress={() => setPicked(s.festival.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                    style={{ width: 116, alignItems: "center", gap: 3, borderRadius: 16, borderWidth: 1.5, padding: 10, borderColor: on ? C.green : C.line, backgroundColor: on ? C.mint : C.white }}>
                    <Emoji size={30}>{s.festival.icon}</Emoji>
                    <Txt size={13} bold center>{t(s.festival.name)}</Txt>
                    <Txt size={11} color={C.muted} center>{festivalDateLabel(s.festival, lang)}</Txt>
                    <Txt size={11} bold color={s.daysLeft <= 7 ? C.greenDark : C.muted}>{left(s)}</Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ paddingHorizontal: 16 }}>
              <FestivalHero status={chosen} title={t(chosen.festival.name)}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Btn small kind="plain" style={{ flex: 1 }} title={`🪔 ${t("Pooja items")}`} onPress={() => router.push("/pooja")} />
                  <Btn small kind="plain" style={{ flex: 1 }} title={`🗓️ ${t("Meal planner")}`} onPress={() => router.push("/meal-planner")} />
                </View>
              </FestivalHero>
            </View>
            <Soon />
            <KitRow title={t("Ready kits for the festival")} sub={t("Everything in one tap. Change the number of people inside.")} kits={kitsOf(chosen.festival.kits)} />
            <ProductRow title={t("Festival shopping")} products={products} />
          </>
        )}
        <View style={{ height: 80 }} />
      </Page>
      <CartBar />
    </View>
  );
}
