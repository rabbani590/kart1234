// Store pickup: the customer collects the order. The website's twin is src/components/checkout/PickupChoice.tsx.
import type { ReactNode } from "react";
import { Linking, Pressable, View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { PickupPlace } from "@/lib/types";
import { Btn, Card, Txt } from "./ui";

/** Google Maps directions: to the marked spot, else by the address. */
const pickupMapUrl = (p: PickupPlace) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat !== undefined && p.lng !== undefined ? `${p.lat},${p.lng}` : `${p.name}, ${p.address}`)}`;

export function PickupChoice({ place, pickup, onChange }: { place: PickupPlace; pickup: boolean; onChange: (pickup: boolean) => void }) {
  const t = useT();
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel={t("Delivery or pickup")}>
        <Choice on={!pickup} onPress={() => onChange(false)}><Txt bold>🛵 {t("Deliver to me")}</Txt></Choice>
        <Choice on={pickup} onPress={() => onChange(true)}>
          <Txt bold>🏪 {t("Store pickup")}</Txt>
          <Txt size={12} color={C.muted}>{t("No delivery charge")}</Txt>
        </Choice>
      </View>
      {pickup && (
        <View style={{ backgroundColor: C.offwhite, borderRadius: 14, padding: 12, gap: 2 }}>
          <Txt size={12} color={C.muted}>{t("Collect from")}</Txt>
          <Txt bold size={15}>{place.name}</Txt>
          <Txt size={13}>{place.address}</Txt>
          <Pressable onPress={() => void Linking.openURL(pickupMapUrl(place))} hitSlop={8} accessibilityRole="link" style={{ paddingTop: 4 }}><Txt bold color={C.green}>{t("Show the way")}</Txt></Pressable>
        </View>
      )}
    </Card>
  );
}

function Choice({ on, onPress, children }: { on: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ flex: 1, minHeight: 62, justifyContent: "center", borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.mint : C.white, borderRadius: 14, padding: 11, gap: 2 }}>
      {children}
    </Pressable>
  );
}

/** On the order: where to collect it, with the code to show while it waits. */
export function PickupCard({ place: p, code }: { place: PickupPlace; code?: string }) {
  const t = useT();
  return (
    <View style={{ borderWidth: 1.5, borderColor: C.green, backgroundColor: C.mint, borderRadius: 16, padding: 14, gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <View style={{ flexGrow: 1, flexBasis: 170 }}>
          <Txt size={12} color={C.muted}>{t(code ? "Collect from" : "Collected from")}</Txt>
          <Txt bold size={15}>🏪 {p.name}</Txt>
          <Txt size={13}>{p.address}</Txt>
        </View>
        {code ? (
          <View>
            <Txt size={12} color={C.muted}>{t("Show this code")}</Txt>
            <Txt size={28} heavy color={C.greenDeep} style={{ letterSpacing: 5 }}>{code}</Txt>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small icon="navigate-outline" style={{ flex: 1 }} title={t("Show the way")} onPress={() => void Linking.openURL(pickupMapUrl(p))} />
        {p.phone ? <Btn small kind="plain" icon="call-outline" style={{ flex: 1 }} title={t("Call the store")} onPress={() => void Linking.openURL(`tel:${p.phone.replace(/[^\d+]/g, "")}`)} /> : null}
      </View>
    </View>
  );
}
