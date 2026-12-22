import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { CartBar } from "@/components/product";
import { KindTile, ShopCard, useNearShops } from "@/components/shops";
import { Btn, Card, Empty, Field, Icon, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useArea, useShop } from "@/lib/shop";
import type { LocalShop } from "@/lib/shops";
import { C } from "@/lib/theme";

/** Every shop that delivers to the picked village, by type. Links can bring a type in `kind` and words in `q`. */
export default function Shops() {
  const first = useLocalSearchParams<{ kind?: string; q?: string }>();
  const t = useT();
  const area = useArea();
  const picked = useShop((s) => s.areaId);
  const { near, error, load } = useNearShops();
  const [kind, setKind] = useState(first.kind ?? "");
  const [q, setQ] = useState(first.q ?? "");
  const [found, setFound] = useState<{ q: string; shops: LocalShop[]; error?: string } | null>(null);
  const text = q.trim();
  const areaId = area?.id;

  // The server also looks in the names of each shop's items.
  useEffect(() => {
    if (!text || !areaId) return;
    let old = false;
    const timer = setTimeout(async () => {
      const r = await api<{ shops: LocalShop[] }>(`/api/shops?areaId=${encodeURIComponent(areaId)}&q=${encodeURIComponent(text)}`);
      if (!old) setFound(r.ok ? { q: text, shops: r.data.shops } : { q: text, shops: [], error: r.error });
    }, 300);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [text, areaId]);

  const all = text ? (found?.q === text ? found.shops : null) : (near?.shops ?? null);
  const shown = all?.filter((s) => !kind || s.kind === kind);
  const failed = text ? found?.q === text && found.error : !near && error;

  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Shops near you")} onRefresh={load}>
        <Card onPress={() => router.push("/location")} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="location" color={C.green} />
          <View style={{ flex: 1 }}>
            <Txt size={12} color={C.muted}>{t("Delivering to")}</Txt>
            <Txt bold>{picked && area ? `${t(area.name)}, ${area.pincode}` : t("Choose your village or area")}</Txt>
          </View>
          <Txt bold color={C.green}>{t("Change")}</Txt>
        </Card>
        <Field label={t("Find a shop, dish or item")} value={q} onChangeText={setQ} placeholder={t("Biryani, tomatoes, bread…")} autoCorrect={false} returnKeyType="search" />
        {!!near?.kinds.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
            <KindTile icon="🏪" name="All shops" on={!kind} onPress={() => setKind("")} />
            {near.kinds.map((k) => <KindTile key={k.id} icon={k.icon} name={k.name} on={kind === k.id} onPress={() => setKind(kind === k.id ? "" : k.id)} />)}
          </ScrollView>
        )}
        {failed ? <><Notice kind="error">{t(failed)}</Notice><Btn kind="plain" title={t("Try again")} onPress={() => (text ? setQ(`${text} `) : void load())} /></> : null}
        {!shown && !failed && <Loading />}
        {shown?.map((s) => <ShopCard key={s.id} shop={s} />)}
        {shown && !shown.length && !failed && (
          text ? <Empty icon="🔍" title={t("No shop has “{q}”", { q: text })} text={t("Check the spelling, or try another name.")} />
            : <Empty icon="🏪" title={t("No shops here yet")} text={t("Local shops will show here when they start delivering to {area}.", { area: t(area?.name ?? "") })} />
        )}
        <Pressable onPress={() => router.dismissTo("/")} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "center", padding: 8 }}><Txt bold color={C.green}>{t("Shop at Pakkinti Basket")}</Txt></Pressable>
        <View style={{ height: 60 }} />
      </Page>
      <CartBar />
    </View>
  );
}
