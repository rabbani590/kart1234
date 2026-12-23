import { useState } from "react";
import { Pressable, View } from "react-native";
import { BuyButton, BuyList, NeedChips, useBuyList } from "@/components/diet";
import { Soon } from "@/components/local";
import { Btn, Card, Emoji, Field, Icon, Page, Sheet, Txt } from "@/components/ui";
import { toggled, useDiet } from "@/lib/diet";
import { useT } from "@/lib/i18n";
import { kitBySlug } from "@/lib/recipes";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { kitFit, MAX_DISHES, MAX_PLATES, NOT_MEDICAL, PLATE_KINDS, plateChoices, plateKind, platesList, suggestDishes, type Plate } from "@/lib/website";

/** One order for people who eat different food. */
export default function FamilyPlates() {
  const t = useT();
  const { list } = useProducts();
  const { plates, addPlate } = useDiet();
  const buy = useBuyList(platesList(plates, list));
  return (
    <Page title={t("Family plates")} footer={buy.items.length ? <BuyButton list={buy} /> : undefined}>
      <Card style={{ gap: 10 }}>
        <Txt size={16} heavy>{t("Who is eating?")}</Txt>
        <Txt size={13} color={C.muted}>{t("Add a plate for each person. Everything comes in one order.")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {PLATE_KINDS.map((k) => <Btn key={k.id} small kind="soft" title={`+ ${k.icon} ${t(k.label)}`} disabled={plates.length >= MAX_PLATES} onPress={() => addPlate(k.id)} />)}
        </View>
        <Txt size={12} color={C.muted}>🔒 {t("Kept only on this phone. The store, shops and riders never see it. Logging out erases it.")}</Txt>
      </Card>
      <Soon />
      {plates.map((p) => <PlateCard key={p.id} plate={p} />)}
      <BuyList list={buy} title={t("One shopping list for everyone")} />
      {plates.length > 0 && <Txt size={12} color={C.muted}>{t(NOT_MEDICAL)}</Txt>}
    </Page>
  );
}

function PlateCard({ plate }: { plate: Plate }) {
  const t = useT();
  const { list } = useProducts();
  const { editPlate, removePlate } = useDiet();
  const [turn, setTurn] = useState(0);
  const [adding, setAdding] = useState(false);
  const kind = plateKind(plate.kind);
  const choices = plateChoices(plate, list).filter((k) => !plate.dishes.includes(k.slug));
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
        <Emoji size={34}>{kind.icon}</Emoji>
        <Field label={t("Name")} placeholder={t(kind.label)} maxLength={30} value={plate.name} onChangeText={(name) => editPlate(plate.id, { name })} style={{ flex: 1 }} />
        <Pressable onPress={() => removePlate(plate.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Remove this plate")} style={{ paddingBottom: 12 }}><Icon name="trash-outline" color={C.red} /></Pressable>
      </View>
      <Txt bold>{t("Food needs")}</Txt>
      <NeedChips value={plate.needs} onToggle={(n) => editPlate(plate.id, { needs: toggled(plate.needs, n) })} />
      {plate.needs.includes("low-sugar") && <Txt size={12} color={C.muted}>{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</Txt>}
      <Txt bold>{t("Dishes")}</Txt>
      {plate.dishes.flatMap((s) => kitBySlug(s) ?? []).map((k) => {
        const { fit, no, unknown } = kitFit(k, plate.needs, list);
        return (
          <View key={k.slug} style={{ backgroundColor: C.offwhite, borderRadius: 12, padding: 10, gap: 3 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Txt bold style={{ flex: 1 }}>{k.icon} {t(k.name)}</Txt>
              <Txt size={12}>{k.veg ? "🟢" : "🔴"}</Txt>
              <Pressable onPress={() => editPlate(plate.id, { dishes: plate.dishes.filter((x) => x !== k.slug) })} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Remove {name}", { name: t(k.name) })}><Icon name="close" size={19} color={C.muted} /></Pressable>
            </View>
            {plate.needs.length > 0 && fit === "yes" && <Txt size={12} bold color={C.greenDark}>✓ {t("Every ingredient fits, by its packet")}</Txt>}
            {fit === "no" && <Txt size={12} bold color={C.red}>✕ {t("Doesn't fit")}{no.length ? `: ${no.map((p) => t(p.name)).join(", ")}` : ""}</Txt>}
            {unknown.length > 0 && <Txt size={12} color={C.muted}>? {t("Not known")}: {unknown.map((p) => t(p.name)).join(", ")}</Txt>}
          </View>
        );
      })}
      {!choices.length && !plate.dishes.length && list.length > 0 && <Txt size={13} color={C.muted}>{t("No dish from our shop fits these food needs.")}</Txt>}
      {choices.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Btn small kind="soft" title={`✨ ${t(plate.dishes.length ? "Choose others for me" : "Choose for me")}`} onPress={() => { editPlate(plate.id, { dishes: suggestDishes(plate, turn, list) }); setTurn(turn + 1); }} />
          {plate.dishes.length < MAX_DISHES && <Btn small kind="plain" icon="add" title={t("Add a dish")} onPress={() => setAdding(true)} />}
        </View>
      )}
      <Sheet open={adding} title={t("Add a dish")} onClose={() => setAdding(false)}>
        {choices.map((k) => (
          <Pressable key={k.slug} onPress={() => { editPlate(plate.id, { dishes: [...plate.dishes, k.slug] }); setAdding(false); }} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 }}>
            <Emoji size={28}>{k.icon}</Emoji>
            <Txt size={15} bold style={{ flex: 1 }}>{t(k.name)}</Txt>
            <Txt size={12}>{k.veg ? "🟢" : "🔴"}</Txt>
          </Pressable>
        ))}
      </Sheet>
    </Card>
  );
}
