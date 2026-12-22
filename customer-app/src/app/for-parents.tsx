import { router } from "expo-router";
import { View } from "react-native";
import { Hero } from "@/components/local";
import { Btn, Card, Emoji, Page, Txt } from "@/components/ui";
import { isForParents, useCheckout } from "@/lib/checkout";
import { addressText } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

const STEPS = [
  { icon: "🏠", text: "Save your parents' address once" },
  { icon: "🛒", text: "Shop from anywhere: Hyderabad, Bangalore or abroad" },
  { icon: "👵", text: "At checkout, pick Parents and pay online" },
  { icon: "📞", text: "We call them before we arrive, and you tell them on WhatsApp" },
];

/** Order from another city and deliver to parents' house. */
export default function ForParents() {
  const t = useT();
  const { loggedIn, addresses } = useSession();
  const pickAddress = useCheckout((s) => s.pickAddress);
  const theirs = addresses.filter(isForParents);
  const add = () => router.push(loggedIn ? "/address?label=Parents" : "/login?next=/address?label=Parents");
  return (
    <Page title={t("Order for your parents")}>
      <Hero icon="👵" title={t("Order for your parents")} tint={["#FFE4E6", "#FFF7ED"]}
        text={t("Living away from home? Send groceries to your parents in Vuyyuru, Katuru, Kankipadu, Pamarru or Pamidimukkala. You order and pay, they just open the door.")} />
      <Card style={{ gap: 12 }}>
        {STEPS.map((x, i) => (
          <View key={x.text} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "#FFF1F2", alignItems: "center", justifyContent: "center" }}><Emoji size={24}>{x.icon}</Emoji></View>
            <Txt size={15} bold style={{ flex: 1 }}>{i + 1}. {t(x.text)}</Txt>
          </View>
        ))}
      </Card>
      {theirs.length > 0 && <Txt size={18} heavy>{t("Parents' address")}</Txt>}
      {theirs.map((a) => (
        <Card key={a.id} style={{ borderColor: "#FECDD3", borderWidth: 2 }}>
          <Txt size={16} bold>👵 {a.name} · +91 {a.phone}</Txt>
          <Txt size={13} color={C.muted}>{addressText(a)}</Txt>
          <Btn title={t("Start shopping for them")} onPress={() => {
            pickAddress(a.id);
            router.dismissTo("/");
          }} />
        </Card>
      ))}
      {theirs.length > 0 && <Txt size={13} color={C.muted}>{t("At checkout, their address is already picked. You can change it there.")}</Txt>}
      <Btn kind={theirs.length ? "plain" : "main"} icon="add" title={t(theirs.length ? "Add another family address" : "Add your parents' address")} onPress={add} />
    </Page>
  );
}
