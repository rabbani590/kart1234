import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Qty } from "@/components/list";
import { Btn, Chip, Emoji, Icon, Notice, Txt } from "@/components/ui";
import { useCart, useCartLines } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { useSession } from "@/lib/session";
import { useProducts, useShop } from "@/lib/shop";
import { canListen, useListen } from "@/lib/speech";
import { shopOf } from "@/lib/shops";
import { C } from "@/lib/theme";
import { ask, picksTotal, welcome, type Pick, type Reply } from "@/lib/website";

type Msg = { id: number; mine: boolean; text: string; reply?: Reply; added?: boolean };
const HELLO: Msg = { id: 0, mine: false, text: "" }; // shown in the language picked now

const toCheckout = () => router.push(useSession.getState().loggedIn ? "/checkout" : "/login?next=/checkout");

/** Pakkinti AI: say what you're cooking or paste a list, and it fills the cart. Links can bring a question in `q`. */
export default function Assistant() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const t = useT();
  const top = useSafeAreaInsets().top;
  const lang = useLang((s) => s.lang);
  const loaded = useShop((s) => s.loadedAt > 0 || s.products.length > 0);
  const { count, subtotal } = useCartLines();
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [can] = useState(canListen);
  const mic = useListen(lang === "te" ? "te-IN" : "en-IN", (said) => void send(said));
  const scroll = useRef<ScrollViewInstance>(null);

  // A tapped suggestion is sent in English but shown in the customer's language.
  async function send(value: string, shown = value) {
    const question = value.trim();
    if (!question) return;
    setText("");
    if (useSession.getState().loggedIn && !useOrders.getState().orders) await useOrders.getState().load();
    const pastOrders = (useOrders.getState().orders ?? []).filter((o) => o.status !== "cancelled").map((o) => o.lines.filter((l) => !shopOf(l.productId))).filter((l) => l.length);
    const cart = useCart.getState();
    // It only knows Pakkinti Basket's own products.
    const own = Object.fromEntries(Object.entries(cart.items).filter(([id]) => !shopOf(Number(id))));
    setMsgs((m) => {
      const about = m.findLast((x) => x.reply?.about)?.reply?.about;
      const reply = ask(question, { cart: own, pastOrders, about }, useLang.getState().lang);
      const id = m[m.length - 1].id + 1;
      return [...m, { id, mine: true, text: shown }, { id: id + 1, mine: false, text: reply.text, reply }];
    });
    const { run } = ask(question, { cart: own, pastOrders }, "en");
    if (run === "clear-cart") cart.clear();
    if (run === "checkout") setTimeout(toCheckout, 900);
  }

  useEffect(() => {
    if (!q || !loaded) return;
    router.setParams({ q: undefined });
    void send(q, t(q));
    // Only a new question from a link starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, loaded]);

  const add = (id: number, picks: Pick[], checkout: boolean) => {
    useCart.getState().addMany(picks);
    if (useCart.getState().ask) return; // first: "Start a new cart?"
    setMsgs((m) => m.map((x) => (x.id === id ? { ...x, added: true } : x)));
    if (checkout) toCheckout();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.white }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[a.head, { paddingTop: top + 10 }]}>
        <View style={a.logo}><Icon name="sparkles" size={20} color={C.white} /></View>
        <View style={{ flex: 1 }}>
          <Txt size={18} heavy accessibilityRole="header">Pakkinti AI</Txt>
          <Txt size={12} color={C.muted} numberOfLines={1}>{t("Your shopping assistant")}</Txt>
        </View>
        {msgs.length > 1 && (
          <Pressable onPress={() => setMsgs([HELLO])} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Start a new chat")}><Icon name="refresh" color={C.muted} /></Pressable>
        )}
        {count > 0 && <Btn small title={`${t("View cart")} · ${rupee(subtotal)}`} onPress={() => router.push("/cart")} />}
      </View>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }} keyboardShouldPersistTaps="handled" onContentSizeChange={() => msgs.length > 1 && scroll.current?.scrollToEnd({ animated: true })}>
        {msgs.map((m) => {
          if (m.mine) return <View key={m.id} style={[a.bubble, a.mine]}><Txt size={15} color={C.white}>{m.text}</Txt></View>;
          const reply = m.id === 0 ? welcome(lang) : m.reply!;
          const adds = reply.actions?.includes("add-all");
          return (
            <View key={m.id} style={{ gap: 8 }}>
              <View style={[a.bubble, a.ai]} accessibilityLiveRegion="polite"><Txt size={15} style={{ lineHeight: 22 }}>{reply.text}</Txt></View>
              {!!reply.picks?.length && <Picks picks={reply.picks} skipped={reply.skipped} added={m.added} showAdd={!!adds} onAdd={(p, go) => add(m.id, p, go)} />}
              {!adds && reply.actions?.includes("checkout") && <Btn title={t("Go to checkout")} onPress={toCheckout} />}
              {reply.chips && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {reply.chips.map((c) => <Chip key={c} title={t(c)} on={false} onPress={() => void send(c, t(c))} />)}
                </View>
              )}
            </View>
          );
        })}
        {mic.error ? <Notice kind="warn">{t(mic.error)}</Notice> : null}
      </ScrollView>

      <View style={a.bar}>
        <TextInput
          value={mic.listening ? mic.heard : text} onChangeText={setText} editable={!mic.listening} onSubmitEditing={() => void send(text)} returnKeyType="send" submitBehavior="submit" multiline maxLength={1000}
          placeholder={t(mic.listening ? "Listening…" : "Try “chicken biryani for 4”")} placeholderTextColor="#94A69B" accessibilityLabel={t("Message Pakkinti AI")} style={a.input}
        />
        <Round icon="camera-outline" label={t("Snap your shopping list")} onPress={() => router.push("/scan-list")} />
        {can && <Round icon={mic.listening ? "stop" : "mic"} red={mic.listening} label={t(mic.listening ? "Stop listening" : "Speak")} onPress={() => void mic.toggle()} />}
        {!!text.trim() && <Round icon="send" green label={t("Send")} onPress={() => void send(text)} />}
      </View>
    </KeyboardAvoidingView>
  );
}

function Round({ icon, label, onPress, green, red }: { icon: "camera-outline" | "mic" | "stop" | "send"; label: string; onPress: () => void; green?: boolean; red?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [a.round, { backgroundColor: red ? "#E53935" : green ? C.green : C.mint, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={21} color={red || green ? C.white : C.greenDark} />
    </Pressable>
  );
}

function Picks({ picks, skipped, added, showAdd, onAdd }: { picks: Pick[]; skipped?: string[]; added?: boolean; showAdd: boolean; onAdd: (p: Pick[], checkout: boolean) => void }) {
  const t = useT();
  const unit = useUnit();
  const { byId } = useProducts();
  const [list, setList] = useState(picks);
  const lines = list.flatMap((k) => (byId.has(k.id) ? [{ ...k, p: byId.get(k.id)! }] : []));
  const left = lines.filter((l) => l.p.inStock);
  return (
    <View style={a.picks}>
      {lines.map(({ p, id, qty, note }) => (
        <View key={id} style={a.pick}>
          <Emoji size={26}>{p.icon}</Emoji>
          <Pressable style={{ flex: 1 }} onPress={() => router.push(`/product/${id}`)} accessibilityRole="button">
            <Txt bold numberOfLines={2}>{t(p.name)}</Txt>
            <Txt size={12} color={C.muted}>{unit(p.unit)} · {rupee(p.price)}{note ? ` · ${t(note)}` : ""}</Txt>
          </Pressable>
          {!p.inStock ? <Txt size={12} bold color={C.red}>{t("Sold out")}</Txt>
            : added || !showAdd ? <Txt bold>× {qty}</Txt>
              : <Qty value={qty} name={t(p.name)} onChange={(n) => setList((l) => (n ? l.map((x) => (x.id === id ? { ...x, qty: n } : x)) : l.filter((x) => x.id !== id)))} />}
        </View>
      ))}
      {!!skipped?.length && <Txt size={12} color={C.muted} style={{ padding: 12 }}>{t("Not added:")} {skipped.join(", ")}</Txt>}
      {showAdd && (
        <View style={{ padding: 12, gap: 10, backgroundColor: C.offwhite }}>
          <Txt><Txt bold>{t("{n} items", { n: left.reduce((n, l) => n + l.qty, 0) })}</Txt> · {rupee(picksTotal(left))}</Txt>
          {added ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Txt bold color={C.green} style={{ flex: 1 }}>✓ {t("Added to cart")}</Txt>
              <Btn small title={t("View cart")} onPress={() => router.push("/cart")} />
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Btn small kind="soft" style={{ flex: 1 }} disabled={!left.length} title={t("Add all to cart")} onPress={() => onAdd(left, false)} />
              <Btn small style={{ flex: 1 }} disabled={!left.length} title={t("Order now")} onPress={() => onAdd(left, true)} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const a = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: 1, borderColor: C.line },
  logo: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  bubble: { maxWidth: "92%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  mine: { alignSelf: "flex-end", backgroundColor: C.green, borderBottomRightRadius: 5 },
  ai: { alignSelf: "flex-start", backgroundColor: C.offwhite, borderBottomLeftRadius: 5 },
  picks: { borderWidth: 1, borderColor: C.line, borderRadius: 16, overflow: "hidden", backgroundColor: C.white },
  pick: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: 1, borderColor: C.line },
  bar: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.line },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: C.ink, backgroundColor: C.offwhite },
  round: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
