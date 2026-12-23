import { router } from "expo-router";
import { Linking } from "react-native";
import { Btn, Card, Page, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

const FAQS = [
  ["Where do you deliver?", "Every village of Vuyyuru, Kankipadu, Pamarru and Pamidimukkala mandals."],
  ["How much is delivery?", "Free on orders above ₹{free}. Below that it is ₹{fee}. Local shop orders always pay ₹{fee}. Some villages have a small distance fee, shown before you pay."],
  ["Is there any other charge?", "A platform fee of ₹{platform} applies to every order. It is shown in the bill before you pay."],
  ["Something is missing or damaged", "Open the order and press “Report a problem” within 48 hours. The store checks it and then refunds you."],
  ["Can I cancel?", "Yes, free of charge until we start packing. Money paid online goes back to the account you paid from, and money paid from your Pakkinti wallet goes back there."],
  ["How do I apply a coupon?", "Open your cart and press “Use a coupon”. One coupon per order, and each coupon only once."],
  ["What is Pakkinti Wallet?", "Money kept in your Pakkinti Basket account. You can pay for orders with it."],
  ["How do I delete my account?", "Open Account, press your name, then “Delete my account”. Your details are erased at once."],
] as const;

export default function Help() {
  const t = useT();
  const c = useShop((s) => s.config);
  const digits = (s?: string) => (s ?? "").replace(/\D/g, "");
  return (
    <Page title={t("Help and contact")}>
      <Card style={{ gap: 12 }}>
        <Txt size={18} heavy>{t("Talk to the store")}</Txt>
        <Txt color={C.muted}>{t("You can also order by phone. Tell us your list and we'll send it.")}</Txt>
        <Btn icon="call" title={t("Call the store")} disabled={!c?.store.phone} onPress={() => void Linking.openURL(`tel:+${digits(c?.store.phone)}`)} />
        <Btn kind="soft" icon="logo-whatsapp" title={t("WhatsApp the store")} disabled={!c?.store.whatsapp} onPress={() => void Linking.openURL(`https://wa.me/${digits(c?.store.whatsapp)}`)} />
        <Btn kind="plain" icon="chatbubble-ellipses-outline" title={t("Write a complaint, with photos")} onPress={() => router.push("/complaints")} />
        {c && <Txt size={13} color={C.muted} center>{t("Open from {from} to {to}", { from: c.store.opensAt, to: c.store.closesAt })}</Txt>}
      </Card>
      {FAQS.filter(([, a]) => !a.includes("{platform}") || c?.delivery.platformFee).map(([q, a]) => (
        <Card key={q}>
          <Txt bold size={15}>{t(q)}</Txt>
          <Txt color={C.muted} style={{ lineHeight: 21 }}>{t(a, { free: c?.delivery.freeAbove ?? 199, fee: c?.delivery.fee ?? 25, platform: c?.delivery.platformFee ?? 0 })}</Txt>
        </Card>
      ))}
    </Page>
  );
}
