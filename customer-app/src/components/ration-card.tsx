import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { RATION_PEOPLE } from "@/lib/website";
import { Btn, Txt } from "./ui";

/** Home page: a month's groceries, one tap for the size of the family. */
export function RationCard() {
  const t = useT();
  return (
    <LinearGradient colors={["#FEF3C7", C.mint]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginTop: 24, marginHorizontal: 16, borderRadius: 22, padding: 16, gap: 10 }}>
      <View>
        <Txt size={18} heavy>🧺 {t("Monthly ration")}</Txt>
        <Txt size={13} color={C.muted}>{t("Rice, dal, oil and more for the whole month, within your budget.")}</Txt>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {RATION_PEOPLE.map((n) => <Btn key={n} small kind="plain" style={{ flex: 1 }} title={t("{n} people", { n })} onPress={() => router.push(`/ration?people=${n}`)} />)}
      </View>
    </LinearGradient>
  );
}
