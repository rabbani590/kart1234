import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { AddButton, CartBar } from "@/components/product";
import { Card, Emoji, Loading, Page, Txt } from "@/components/ui";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { useMandi } from "@/lib/mandi";
import { C } from "@/lib/theme";

const WHY = [
  { icon: "🚜", title: "Mandi rate", text: "What we pay at the wholesale market early in the morning." },
  { icon: "🧺", title: "Our price", text: "Covers sorting, wastage, packing and 10-minute delivery." },
  { icon: "🤝", title: "Fair to you", text: "If you find a lower price in Vuyyuru today, tell us and we'll match it." },
];
const num = { width: 58, alignItems: "flex-end" } as const;

/** Today's wholesale vegetable rates next to our prices. */
export default function Mandi() {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const { rows, day, loading } = useMandi();
  const date = new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Mandi prices")} sub={t("Market rate vs our price, per kg")}>
        {loading ? <Loading /> : !rows.length ? <Card><Txt color={C.muted} center>{t("The store hasn't posted today's market rates yet. Please check again later.")}</Txt></Card> : (
          <>
            <Card style={{ gap: 2 }}>
              <Txt bold>📅 {date}</Txt>
              <Txt size={12} color={C.muted}>{t("Rates from today's Vuyyuru market")}</Txt>
            </Card>
            <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.ink, paddingHorizontal: 12, paddingVertical: 9 }}>
                <Txt size={12} bold color={C.white} style={{ flex: 1 }}>{t("Vegetable")}</Txt>
                <View style={num}><Txt size={11.5} bold color={C.white} style={{ textAlign: "right" }}>{t("Mandi /kg")}</Txt></View>
                <View style={num}><Txt size={11.5} bold color={C.white} style={{ textAlign: "right" }}>{t("Our /kg")}</Txt></View>
                <View style={{ width: 74 }} />
              </View>
              {rows.map((r) => {
                const d = r.today - r.yesterday;
                return (
                  <View key={r.group} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderColor: C.line }}>
                    <Pressable onPress={() => router.push(`/product/${r.product.id}`)} accessibilityRole="button" style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Emoji size={24}>{r.product.icon}</Emoji>
                      <View style={{ flex: 1 }}>
                        <Txt size={13} bold numberOfLines={2}>{t(r.product.name)}</Txt>
                        <Txt size={11} color={C.muted}>{unit(r.product.unit)} · {rupee(r.product.price)}</Txt>
                      </View>
                    </Pressable>
                    <View style={num}>
                      <Txt size={13} bold color={C.muted}>{rupee(r.today)}</Txt>
                      {d !== 0 && <Txt size={11} color={d > 0 ? C.red : C.greenDark} accessibilityLabel={`${t("Since yesterday")}: ${d > 0 ? "+" : "−"}${rupee(Math.abs(d))}`}>{d > 0 ? "▲" : "▼"} {rupee(Math.abs(d))}</Txt>}
                    </View>
                    <View style={num}><Txt heavy>{rupee(r.kartKg)}</Txt></View>
                    <View style={{ width: 74 }}><AddButton product={r.product} /></View>
                  </View>
                );
              })}
            </Card>
            <View style={{ backgroundColor: C.mint, borderRadius: 16, padding: 14, gap: 12 }}>
              {WHY.map((x) => (
                <View key={x.title} style={{ flexDirection: "row", gap: 10 }}>
                  <Emoji size={24}>{x.icon}</Emoji>
                  <View style={{ flex: 1 }}><Txt bold>{t(x.title)}</Txt><Txt size={13} color={C.muted}>{t(x.text)}</Txt></View>
                </View>
              ))}
            </View>
          </>
        )}
        <View style={{ height: 70 }} />
      </Page>
      <CartBar />
    </View>
  );
}
