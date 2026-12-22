import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { Btn, Card, Emoji, Empty, Icon, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useCart, useCartLines } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";

type RegularList = { items: Record<string, number>; updatedAt: number };

export default function Regular() {
  const t = useT();
  const unit = useUnit();
  const loggedIn = useSession((s) => s.loggedIn);
  const { byId } = useProducts();
  const { lines: cart } = useCartLines();
  const addMany = useCart((s) => s.addMany);
  const [items, setItems] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<{ list: RegularList }>("/api/me/regular-list");
    if (r.ok) setItems(r.data.list.items);
    setError(r.ok ? "" : r.error);
  }, []);
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("My regular list")} />;

  async function save(next: Record<string, number>) {
    const before = items;
    setItems(next);
    setBusy(true);
    const r = await api<{ list: RegularList }>("/api/me/regular-list", { method: "PUT", body: { items: next } });
    setBusy(false);
    if (r.ok) return setError("");
    setItems(before);
    setError(r.error);
  }
  const change = (id: string, qty: number) => {
    const next = { ...items };
    if (qty > 0) next[id] = Math.min(20, qty);
    else delete next[id];
    void save(next);
  };
  const lines = Object.entries(items ?? {}).flatMap(([id, qty]) => (byId.get(Number(id)) ? [{ id, qty, p: byId.get(Number(id))! }] : []));
  const total = lines.reduce((n, l) => n + l.p.price * l.qty, 0);
  const cartItems = Object.fromEntries(cart.map((l) => [l.product.id, l.qty]));

  return (
    <Page title={t("My regular list")} sub={t("Things you buy every month")} onRefresh={load} footer={lines.length ? (
      <Btn icon="cart-outline" title={`${t("Add all to cart")} · ${rupee(total)}`} onPress={() => {
        const added = addMany(lines.map((l) => ({ id: Number(l.id), qty: l.qty })));
        void api("/api/me/regular-list", { method: "PUT", body: { addedToCart: true } });
        router.push(added < lines.length ? "/cart?missed=1" : "/cart");
      }} />
    ) : undefined}>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {!items && !error && <Loading />}
      {items && !lines.length && <Empty icon="📝" title={t("Your list is empty")} text={t("Fill your cart with what you buy every month, then save it here.")} />}
      {lines.length > 0 && (
        <Card style={{ gap: 14 }}>
          {lines.map(({ id, qty, p }) => (
            <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Emoji size={28}>{p.icon}</Emoji>
              <View style={{ flex: 1 }}>
                <Txt bold>{t(p.name)}</Txt>
                <Txt size={12} color={p.inStock ? C.muted : C.red}>{p.inStock ? `${unit(p.unit)} · ${rupee(p.price)}` : t("Sold out")}</Txt>
              </View>
              <Pressable disabled={busy} onPress={() => change(id, qty - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("One less")}><Icon name={qty === 1 ? "trash-outline" : "remove-circle-outline"} size={26} color={C.green} /></Pressable>
              <Txt size={16} heavy style={{ minWidth: 22 }} center>{qty}</Txt>
              <Pressable disabled={busy} onPress={() => change(id, qty + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("One more")}><Icon name="add-circle-outline" size={26} color={C.green} /></Pressable>
            </View>
          ))}
        </Card>
      )}
      {items && cart.length > 0 && <Btn kind="soft" icon="save-outline" title={t(lines.length ? "Add my cart to this list" : "Save my cart as the list")} busy={busy} onPress={() => void save({ ...items, ...cartItems })} />}
    </Page>
  );
}
