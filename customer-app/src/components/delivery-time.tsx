// At checkout: deliver now or in a picked time today or tomorrow, and a note for the rider.
import { Pressable, View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { openWindows, slotDate, type OrderSlot } from "@/lib/website";
import { Card, Chip, Field, Radio, Txt } from "./ui";

/** `slot` null means now. Local shops deliver right away, so they get no times (`nowOnly`). `after`: ordered with neighbours, delivered after that time. */
export function DeliveryTime({ slot, onSlot, minutes, nowOnly, pickup, after }: { after?: string; slot: OrderSlot | null; onSlot: (s: OrderSlot | null) => void; minutes: number; nowOnly: boolean; pickup?: boolean }) {
  const t = useT();
  const now = Date.now();
  const days = [slotDate(now), slotDate(now, 1)].filter((d) => openWindows(d, now).length);
  const pickDay = (date: string) => {
    const open = openWindows(date, now);
    onSlot({ date, window: slot && open.includes(slot.window) ? slot.window : open[0] });
  };
  const Choice = ({ on, title, text, onPress }: { on: boolean; title: string; text: string; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
      <Radio on={on} />
      <View style={{ flex: 1 }}>
        <Txt bold size={15}>{title}</Txt>
        <Txt size={12} color={C.muted}>{text}</Txt>
      </View>
    </Pressable>
  );
  return (
    <Card style={{ gap: 12 }}>
      <Txt size={16} heavy>{t(pickup ? "Collection time" : "Delivery time")}</Txt>
      <Choice on={!slot} title={`⚡ ${after ? t("After {time}", { time: after }) : t(pickup ? "As soon as it is ready" : "Instant delivery")}`} text={after ? t("Together with your neighbours' orders") : pickup ? t("We send you a message when you can come") : t("Arrives in about {n} minutes", { n: minutes })} onPress={() => onSlot(null)} />
      {!nowOnly && <Choice on={!!slot} title={`🗓️ ${t(pickup ? "Collect later" : "Schedule for later")}`} text={t("Pick a 2-hour slot today or tomorrow")} onPress={() => !slot && pickDay(days[0])} />}
      {!nowOnly && slot && (
        <View style={{ gap: 10, backgroundColor: C.offwhite, borderRadius: 14, padding: 10 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {days.map((d) => <Chip key={d} title={t(d === slotDate(now) ? "Today" : "Tomorrow")} on={slot.date === d} onPress={() => pickDay(d)} />)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {openWindows(slot.date, now).map((w) => <Chip key={w} title={w} on={slot.window === w} onPress={() => onSlot({ ...slot, window: w })} />)}
          </View>
        </View>
      )}
    </Card>
  );
}

export function RiderNote({ note, onNote, pickup }: { note: string; onNote: (s: string) => void; pickup?: boolean }) {
  const t = useT();
  return (
    <Card>
      <Field label={t(pickup ? "Note for the store (optional)" : "Delivery instructions (optional)")} value={note} onChangeText={onNote} maxLength={120} placeholder={t(pickup ? "e.g. My brother will collect it" : "e.g. Don't ring the bell, leave at the gate")} />
    </Card>
  );
}
