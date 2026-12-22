import { router } from "expo-router";
import { View } from "react-native";
import { NeedLogin } from "@/components/account";
import { Btn, Card, Empty, Page, Txt } from "@/components/ui";
import { addressText } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

export default function Addresses() {
  const t = useT();
  const { loggedIn, addresses, refresh } = useSession();
  if (!loggedIn) return <NeedLogin title={t("Saved addresses")} />;
  return (
    <Page title={t("Saved addresses")} onRefresh={refresh} footer={<Btn icon="add" title={t("Add a new address")} onPress={() => router.push("/address")} />}>
      {!addresses.length && <Empty icon="🏠" title={t("No saved addresses")} />}
      {addresses.map((a) => (
        <Card key={a.id} onPress={() => router.push(`/address?id=${a.id}`)}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Txt size={16} bold>{t(a.label)}</Txt>
            {a.isDefault && <View style={{ backgroundColor: C.mint, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}><Txt size={11} bold color={C.greenDark}>{t("Default")}</Txt></View>}
            <View style={{ flex: 1 }} />
            <Txt bold color={C.green}>{t("Edit")}</Txt>
          </View>
          <Txt color={C.muted}>{addressText(a)}</Txt>
          <Txt size={13}>{a.name} · {a.phone}</Txt>
        </Card>
      ))}
    </Page>
  );
}
