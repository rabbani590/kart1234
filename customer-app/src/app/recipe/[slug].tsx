import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { ReadyMade } from "@/components/ready-made";
import { Btn, Card, Emoji, Empty, Icon, Page, Txt } from "@/components/ui";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { kitItems, KITS } from "@/lib/recipes";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";

export default function RecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const unit = useUnit();
  const kit = KITS.find((k) => k.slug === slug);
  const { groups } = useProducts();
  const addMany = useCart((s) => s.addMany);
  const [people, setPeople] = useState(kit?.serves ?? 4);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({}); // items ticked the other way than usual
  const items = useMemo(() => (kit ? kitItems(kit, people, groups) : []), [kit, people, groups]);
  if (!kit) return <Page title={t("Recipes")}><Empty icon="🍛" title={t("Recipe not found")} /></Page>;

  const ticked = (x: (typeof items)[number]) => !!x.product?.inStock && x.optional === !!flipped[x.group];
  const chosen = items.filter(ticked);
  const total = chosen.reduce((n, x) => n + x.product!.price * x.qty, 0);

  return (
    <Page
      title={t(kit.name)}
      footer={
        <Btn title={`${t("Add {n} items", { n: chosen.length })} · ${rupee(total)}`} icon="cart-outline" disabled={!chosen.length}
          onPress={() => {
            addMany(chosen.map((x) => ({ id: x.product!.id, qty: x.qty })));
            router.push("/cart");
          }} />
      }
    >
      <Card style={{ alignItems: "center" }}>
        <Emoji size={84}>{kit.icon}</Emoji>
        <Txt center>{t(kit.desc)}</Txt>
        <Txt size={13} color={C.muted}>{kit.veg ? `🟢 ${t("Veg")}` : `🔴 ${t("Non-veg")}`}{kit.minutes ? ` · ${t("{n} min", { n: kit.minutes })}` : ""}</Txt>
        {kit.video && (
          <Btn small kind="plain" icon="logo-youtube" title={t("Watch the video")} onPress={() => void Linking.openURL(`https://www.youtube.com/watch?v=${kit.video!.id}`)} />
        )}
      </Card>
      <ReadyMade slug={kit.slug} />
      <Card style={{ flexDirection: "row", alignItems: "center" }}>
        <Txt bold size={15} style={{ flex: 1 }}>{t("How many people?")}</Txt>
        <Round icon="remove" label={t("One less")} onPress={() => setPeople(Math.max(1, people - 1))} />
        <Txt size={18} heavy style={{ minWidth: 34 }} center>{people}</Txt>
        <Round icon="add" label={t("One more")} onPress={() => setPeople(Math.min(20, people + 1))} />
      </Card>
      <Card style={{ gap: 0 }}>
        <Txt size={16} heavy style={{ marginBottom: 6 }}>{t("Ingredients")}</Txt>
        {items.map((x) => {
          const on = ticked(x);
          const p = x.product;
          return (
            <Pressable key={x.group} disabled={!p?.inStock} onPress={() => setFlipped((f) => ({ ...f, [x.group]: !f[x.group] }))}
              accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !p?.inStock }}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, opacity: p?.inStock ? 1 : 0.5 }}>
              <Icon name={on ? "checkbox" : "square-outline"} color={on ? C.green : "#A9B8AF"} />
              <Emoji size={24}>{p?.icon ?? "🧺"}</Emoji>
              <View style={{ flex: 1 }}>
                <Txt bold>{p ? t(p.name) : x.group.replace(/-/g, " ")}</Txt>
                <Txt size={12} color={C.muted}>{p?.inStock ? `${unit(p.unit)} × ${x.qty}${x.optional ? ` · ${t("You may have this at home")}` : ""}` : t(p ? "Sold out" : "Not in our shop yet")}</Txt>
              </View>
              {p && <Txt bold>{rupee(p.price * x.qty)}</Txt>}
            </Pressable>
          );
        })}
      </Card>
      <Btn kind="soft" icon="sparkles" title={t("Ask Pakkinti AI to fit this in a budget")} onPress={() => router.push(`/assistant?q=${encodeURIComponent(`${kit.name} for ${people} under ₹${Math.max(100, Math.round((total * 0.8) / 50) * 50)}`)}`)} />
      <Card style={{ gap: 12 }}>
        <Txt size={16} heavy>{t("How to cook")}</Txt>
        {kit.steps.map((step, i) => (
          <View key={step} style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" }}><Txt size={13} heavy color={C.greenDark}>{i + 1}</Txt></View>
            <Txt style={{ flex: 1, lineHeight: 21 }}>{t(step)}</Txt>
          </View>
        ))}
        {kit.tip && <Txt size={13} color={C.amber}>💡 {t(kit.tip)}</Txt>}
      </Card>
    </Page>
  );
}

function Round({ icon, label, onPress }: { icon: "add" | "remove"; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} color={C.greenDark} />
    </Pressable>
  );
}
