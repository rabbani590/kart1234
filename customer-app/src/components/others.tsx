// Ordering for someone else: parents in another house, or a member of the family account.
import { router } from "expo-router";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { parentsMessage, useCheckout, whatsapp } from "@/lib/checkout";
import { useBuyer, useFamily, type Member } from "@/lib/family";
import { rupee } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { Btn, Card, Chip, Icon, Txt } from "./ui";

const box = { backgroundColor: "#FFF1F2", borderRadius: 16, padding: 14, gap: 8 } as const;

/** After ordering for parents: tell them on WhatsApp or call them, in one tap. */
export function ShareWithParents({ to, orderId }: { to: { name: string; phone: string; hidePrices: boolean }; orderId: string }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const store = useShop((s) => s.config?.store.phone ?? "");
  return (
    <View style={box}>
      <Txt size={16} bold>👵 {t("Sending to {name}", { name: to.name })}</Txt>
      <Txt size={13} color={C.muted}>
        {t("We'll call {phone} before reaching the house.", { phone: `+91 ${to.phone}` })}{to.hidePrices ? ` ${t("No bill with prices goes in the bag.")}` : ""}
      </Txt>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small style={{ flex: 1 }} icon="logo-whatsapp" title={t("Tell {name} on WhatsApp", { name: to.name })} onPress={() => void Linking.openURL(whatsapp(parentsMessage(to.name, orderId, store, lang === "te"), to.phone))} />
        <Btn small kind="soft" icon="call" title={t("Call")} onPress={() => void Linking.openURL(`tel:+91${to.phone}`)} />
      </View>
    </View>
  );
}

/** At checkout, when the order goes to parents. */
export function ParentsOptions({ name, phone }: { name: string; phone: string }) {
  const t = useT();
  const { hidePrices, setHidePrices } = useCheckout();
  return (
    <View style={box}>
      <Txt size={16} bold>👵 {t("Sending to {name}", { name })}</Txt>
      <Txt size={13}>📞 {t("Our delivery person calls {phone} before reaching the house.", { phone: `+91 ${phone}` })}</Txt>
      <Txt size={13}>💬 {t("After you order, tell them on WhatsApp in one tap.")}</Txt>
      <Txt size={13}>💳 {t("Pay online so they don't have to pay at the door.")}</Txt>
      <Pressable onPress={() => setHidePrices(!hidePrices)} accessibilityRole="checkbox" accessibilityState={{ checked: hidePrices }} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
        <Icon name={hidePrices ? "checkbox" : "square-outline"} color={hidePrices ? C.green : C.muted} />
        <Txt bold style={{ flex: 1 }}>{t("Don't put the bill in the bag (hide prices from them)")}</Txt>
      </Pressable>
    </View>
  );
}

export const overLimit = (m: Member | undefined, total: number) => !!m?.limit && m.spent + total > m.limit;

/** At checkout, for family accounts: who is ordering, and whether it fits their monthly limit. */
export function OrderingFor({ total }: { total: number }) {
  const t = useT();
  const { family, setBuyer } = useFamily();
  const buyer = useBuyer();
  if (!family || !buyer) return null;
  const over = overLimit(buyer, total);
  return (
    <Card>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Txt size={16} heavy style={{ flex: 1 }}>👨‍👩‍👧 {t("Ordering for {family}", { family: family.name })}</Txt>
        <Pressable onPress={() => router.push("/family")} hitSlop={10} accessibilityRole="button"><Txt bold color={C.green}>{t("Manage")}</Txt></Pressable>
      </View>
      <Txt size={13} color={C.muted}>{family.isOwner ? t("Who is placing this order?") : t("Ordering as {name}", { name: buyer.name })}</Txt>
      {family.isOwner && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {family.members.map((m) => <Chip key={m.id} title={`${m.name} · ${t(m.relation)}`} on={m.id === buyer.id} onPress={() => setBuyer(m.id)} />)}
        </ScrollView>
      )}
      {buyer.limit ? (
        <Txt size={13} bold={over} color={over ? C.red : C.muted}>
          {over ? t("{name} can spend {limit} a month on the family account. {left} is left.", { name: buyer.name, limit: rupee(buyer.limit), left: rupee(buyer.left ?? 0) }) : t("{name} has spent {spent} of {limit} this month.", { name: buyer.name, spent: rupee(buyer.spent), limit: rupee(buyer.limit) })}
        </Txt>
      ) : null}
    </Card>
  );
}
