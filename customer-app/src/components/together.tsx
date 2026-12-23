// Ordering with neighbours: the box at checkout, the way in from the cart, and the card on an order.
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { whatsapp } from "@/lib/checkout";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { paidOnline } from "@/lib/pay";
import { C } from "@/lib/theme";
import { useTogether, useTogetherGroup } from "@/lib/together";
import type { Order, TogetherGroup } from "@/lib/types";
import { clockIST, MAX_HOMES, sharedDelivery, sharesDelivery, waitsForNeighbours } from "@/lib/website";
import { Btn, Card, Emoji, Icon, Notice, Txt } from "./ui";

export function useHomesIn() {
  const t = useT();
  return (n: number) => (n ? t(n === 1 ? "{n} home is in" : "{n} homes are in", { n }) : t("No home has ordered yet"));
}

/** Sends the link to neighbours. */
export function ShareTogether({ group: g }: { group: TogetherGroup }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const text = `${t("I am ordering from Pakkinti Basket for {area}. Add your items before {time} and we share the delivery charge: as low as {amount} each.", { area: t(g.areaName), time: clockIST(g.closesAt), amount: rupee(sharedDelivery(MAX_HOMES)) })} ${g.link}`;
  return (
    <View style={{ gap: 8 }}>
      <Btn icon="logo-whatsapp" title={t("Share on WhatsApp")} onPress={() => void Linking.openURL(whatsapp(text))} />
      <Btn small kind="plain" icon="copy-outline" title={t(copied ? "Copied ✓" : "Copy link")} onPress={() => {
        void Clipboard.setStringAsync(g.link).then(() => setCopied(true), () => {});
        setTimeout(() => setCopied(false), 2500);
      }} />
    </View>
  );
}

export function TogetherBox({ group: g, problem, charged }: { group: TogetherGroup; problem: string; charged: boolean }) {
  const t = useT();
  const homesIn = useHomesIn();
  const next = Math.max(2, g.homes + 1);
  return (
    <Card style={{ backgroundColor: C.mint, borderWidth: 1.5, borderColor: C.green }}>
      <Txt size={16} heavy>👥 {t("Ordering with your neighbours")}</Txt>
      <Txt size={13}>{t("Open until {time}", { time: clockIST(g.closesAt) })} · {homesIn(g.homes)}</Txt>
      {problem ? <Notice kind="error">{problem}</Notice> : (
        <Txt size={13}>
          {charged
            ? t("You pay {full} for delivery now. If {n} homes order, it becomes {amount} and you get {back} back.", { full: rupee(g.deliveryFee), n: next, amount: rupee(sharedDelivery(next)), back: rupee(g.deliveryFee - sharedDelivery(next)) })
            : t("Your delivery is free already. Joining makes it cheaper for your neighbours.")}{" "}
          {t("We deliver after it closes.")}
        </Txt>
      )}
      <Pressable onPress={() => useTogether.getState().setCode(null)} hitSlop={8} accessibilityRole="button"><Txt size={13} bold color={C.greenDark} style={{ textDecorationLine: "underline", paddingVertical: 4 }}>{t("Order on my own instead")}</Txt></Pressable>
    </Card>
  );
}

/** A small way in, for orders that pay a delivery charge. */
export function TogetherHint({ group }: { group: TogetherGroup | null }) {
  const t = useT();
  return (
    <Card onPress={() => router.push(group ? `/together?code=${group.code}` : "/together")} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.mint }}>
      <Emoji size={26}>👥</Emoji>
      <View style={{ flex: 1 }}>
        <Txt bold>{t(group ? "Ordering with your neighbours" : "Order with neighbours")}</Txt>
        <Txt size={12} color={C.muted}>{group ? t("Open until {time}", { time: clockIST(group.closesAt) }) : t("Split the delivery charge and pay as low as {amount}", { amount: rupee(sharedDelivery(MAX_HOMES)) })}</Txt>
      </View>
      <Icon name="chevron-forward" size={18} color={C.muted} />
    </Card>
  );
}

/** On an order: who is in while it waits, and what sharing saved afterwards. */
export function TogetherCard({ order: o }: { order: Order }) {
  const t = useT();
  const homesIn = useHomesIn();
  const waits = waitsForNeighbours(o, Date.now());
  const { group: g } = useTogetherGroup(waits ? o.together!.code : null);
  const s = o.together!;
  if (!waits) {
    if (s.homes === undefined) return null; // closing this minute
    return (
      <Card style={{ backgroundColor: C.mint }}>
        <Txt size={15} bold>👥 {sharesDelivery(o) ? t("Shared with neighbours: {n} homes, one trip", { n: s.homes }) : t("No neighbour joined this time")}</Txt>
        <Txt size={13}>
          {s.back ? t(!o.paid ? "{amount} is taken off your bill." : paidOnline(o) ? "{amount} goes back to the account you paid from." : "{amount} is back in your Pakkinti wallet.", { amount: rupee(s.back) })
            : t(sharesDelivery(o) ? "Your delivery was free already." : "Your order goes as a normal order.")}
        </Txt>
      </Card>
    );
  }
  if (!g?.open) return null;
  return (
    <Card style={{ backgroundColor: C.mint, borderWidth: 1.5, borderColor: C.green, gap: 10 }}>
      <Txt size={15} bold>👥 {homesIn(g.homes)}</Txt>
      <Txt size={13}>
        {g.homes >= 2 ? `${t("Delivery is {amount} for each home.", { amount: rupee(g.deliveryNow) })} ` : ""}
        {g.homes < g.maxHomes ? t("One more home makes it {amount} each.", { amount: rupee(g.deliveryNext) }) : ""}
      </Txt>
      <ShareTogether group={g} />
    </Card>
  );
}
