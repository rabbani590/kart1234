import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { ShareTogether, useHomesIn } from "@/components/together";
import { Btn, Card, Chip, Emoji, Empty, Field, Icon, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useArea, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { codeIn, useTogether, useTogetherGroup } from "@/lib/together";
import type { TogetherGroup } from "@/lib/types";
import { clockIST, DELIVERY_FEE, FREE_DELIVERY_ABOVE, MAX_HOMES, MIN_ITEMS, OPEN_MINUTES, sharedDelivery } from "@/lib/website";

export default function Together() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const given = codeIn(code ?? "");
  return given ? <Shared key={given} code={given} /> : <Start />;
}

// ---------- Starting or joining one ----------

function Start() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const area = useArea();
  const saved = useTogether((s) => s.code);
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<TogetherGroup | null>(null);
  const [link, setLink] = useState("");
  useFocusEffect(useCallback(() => {
    if (!loggedIn) return setOpen(null);
    void api<{ group: TogetherGroup | null }>("/api/together").then((r) => r.ok && setOpen(r.data.group));
  }, [loggedIn]));
  const current = open?.code ?? saved;

  async function start() {
    if (!loggedIn) return router.push("/login?next=/together");
    if (!area) return;
    setBusy(true);
    setError("");
    const r = await api<{ group: TogetherGroup }>("/api/together", { body: { areaId: area.id, minutes } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    useTogether.getState().setCode(r.data.group.code);
    router.push(`/together?code=${r.data.group.code}`);
  }

  const steps = [
    t("Start a shared order and send the link to people on your street."),
    t("Each home adds its own items and pays its own bill. Nobody sees what the others buy."),
    t("When the time is over, one rider brings everything and the delivery charge is split."),
  ];
  const rules = [
    t("Up to {n} homes in the same delivery area, with items for {amount} or more from each home.", { n: MAX_HOMES, amount: rupee(MIN_ITEMS) }),
    t("You pay the normal {amount} when you order. When neighbours join, the difference comes back the way you paid. Cash and khata bills get lower.", { amount: rupee(DELIVERY_FEE) }),
    t("If nobody joins, it is a normal order with the normal delivery charge."),
    t("Delivery is still free when your items cost {amount} or more.", { amount: rupee(FREE_DELIVERY_ABOVE) }),
    t("You can cancel until the shared order closes. After that, please call the store."),
  ];
  return (
    <Page title={t("Order with neighbours")}>
      {current && (
        <Card onPress={() => router.push(`/together?code=${current}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.mint }}>
          <Emoji size={24}>👥</Emoji>
          <Txt bold style={{ flex: 1 }}>{t("Open your shared order")}</Txt>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </Card>
      )}
      <Card style={{ backgroundColor: C.mint, gap: 10 }}>
        <Txt size={17} heavy color={C.greenDeep}>{t("Pay as low as {low} for delivery, not {full}", { low: rupee(sharedDelivery(MAX_HOMES)), full: rupee(DELIVERY_FEE) })}</Txt>
        {steps.map((x, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.green, alignItems: "center", justifyContent: "center" }}><Txt size={12} bold color={C.white}>{i + 1}</Txt></View>
            <Txt style={{ flex: 1 }}>{x}</Txt>
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[2, 3, 4, 5].map((n) => (
            <View key={n} style={{ flex: 1, backgroundColor: C.white, borderRadius: 12, paddingVertical: 8, alignItems: "center" }}>
              <Txt size={11} color={C.muted} center>{t("{n} homes", { n })}</Txt>
              <Txt size={16} heavy>{rupee(sharedDelivery(n))}</Txt>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt size={17} heavy>{t("Start a shared order")}</Txt>
        <Pressable onPress={() => router.push("/location")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.offwhite, borderRadius: 14, padding: 12 }}>
          <Icon name="location" color={C.green} />
          <View style={{ flex: 1 }}>
            <Txt size={12} color={C.muted}>{t("Your delivery area")}</Txt>
            <Txt bold>{area ? t(area.name) : t("Choose your village or area")}</Txt>
          </View>
          <Txt bold color={C.green}>{t("Change")}</Txt>
        </Pressable>
        <Txt bold>{t("How long can neighbours join?")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {OPEN_MINUTES.map((m) => <Chip key={m} title={m < 60 ? t("{n} minutes", { n: m }) : m === 60 ? t("1 hour") : t("{n} hours", { n: m / 60 })} on={minutes === m} onPress={() => setMinutes(m)} />)}
        </View>
        {error ? <Notice kind="error">{t(error)}</Notice> : null}
        <Btn title={t(loggedIn ? "Start and get the link" : "Log in to start")} busy={busy} onPress={() => void start()} />
      </Card>

      <Card style={{ gap: 10 }}>
        <Field label={t("Did a neighbour send you a link?")} placeholder={t("Paste the link here")} value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} />
        <Btn small kind="soft" title={t("Open it")} disabled={codeIn(link).length < 6} onPress={() => router.push(`/together?code=${codeIn(link)}`)} />
      </Card>

      <View style={{ gap: 6 }}>
        {rules.map((r) => <Txt key={r} size={13} color={C.muted}>• {r}</Txt>)}
      </View>
    </Page>
  );
}

// ---------- One shared order ----------

function Shared({ code }: { code: string }) {
  const t = useT();
  const { group: g, error, look } = useTogetherGroup(code);
  const title = t("Order with neighbours");
  if (g === undefined) return <Page title={title}><Loading /></Page>;
  if (g?.open) return <Open g={g} look={look} />;
  const fresh = () => {
    if (useTogether.getState().code === code) useTogether.getState().setCode(null);
    router.replace("/together");
  };
  return (
    <Page title={title} onRefresh={look}>
      {g ? (
        <Empty
          icon="🛵"
          title={t("This shared order has closed")}
          text={g.homes > 1 ? t("{n} homes shared it. Delivery is {amount} for each home.", { n: g.homes, amount: rupee(g.deliveryNow) }) : undefined}
          action={t(g.myOrderId ? "See my order" : "Start a new one")}
          onAction={() => (g.myOrderId ? router.push(`/order/${g.myOrderId}`) : fresh())}
        />
      ) : <Empty icon="🔎" title={t(error)} action={t("Start a new one")} onAction={fresh} />}
    </Page>
  );
}

function Open({ g, look }: { g: TogetherGroup; look: () => Promise<void> }) {
  const t = useT();
  const homesIn = useHomesIn();
  const loggedIn = useSession((s) => s.loggedIn);
  const hasItems = useCart((s) => Object.keys(s.items).length > 0);
  const area = useArea();
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);
  const full = g.homes >= g.maxHomes;

  function join() {
    if (!loggedIn) return router.push(`/login?next=${encodeURIComponent(`/together?code=${g.code}`)}`);
    useTogether.getState().setCode(g.code);
    if (area?.id !== g.areaId) useShop.getState().setArea(g.areaId); // prices, stock and the address go by the area
    if (hasItems) router.push("/cart");
    else router.dismissTo("/");
  }
  async function end() {
    setBusy(true);
    const r = await api(`/api/together/${g.code}/close`, { method: "POST" });
    setBusy(false);
    setEnding(false);
    if (!r.ok) return setError(r.error);
    if (useTogether.getState().code === g.code) useTogether.getState().setCode(null);
    void look();
  }

  return (
    <Page title={t("Order with neighbours")} onRefresh={look}>
      <View style={{ backgroundColor: C.green, borderRadius: 20, padding: 18, gap: 6 }} accessibilityLiveRegion="polite">
        <Txt size={13} color={C.white}>{g.mine ? t("Your shared order") : g.startedBy ? t("{name} invited you", { name: g.startedBy }) : t("Your neighbour invited you")} · 📍 {t(g.areaName)}</Txt>
        <Txt size={23} heavy color={C.white}>{t("Join before {time}", { time: clockIST(g.closesAt) })}</Txt>
        <Txt size={13} color={C.white}>{t("{n} minutes left", { n: Math.max(0, Math.round((g.closesAt - now) / 60_000)) })}</Txt>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
          {Array.from({ length: g.maxHomes }, (_, i) => (
            <View key={i} style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", ...(i < g.homes ? { backgroundColor: C.white } : { borderWidth: 2, borderStyle: "dashed", borderColor: "#FFFFFF80" }) }}>
              {i < g.homes && <Emoji size={18}>🏠</Emoji>}
            </View>
          ))}
        </View>
        <Txt bold color={C.white}>{homesIn(g.homes)}</Txt>
        <Txt bold color={C.white}>
          {g.homes < 2 ? t("Delivery is {full} for one home, and {amount} each when 2 homes order.", { full: rupee(g.deliveryFee), amount: rupee(sharedDelivery(2)) })
            : full ? t("Delivery is {amount} for each home.", { amount: rupee(g.deliveryNow) })
            : t("Delivery is {amount} each now, and {next} each when one more home orders.", { amount: rupee(g.deliveryNow), next: rupee(g.deliveryNext) })}
        </Txt>
      </View>

      {g.myOrderId ? (
        <Card style={{ gap: 10 }}>
          <Txt bold>✅ {t("Your order is in. We pack it when the shared order closes.")}</Txt>
          <Btn kind="soft" title={t("See my order")} onPress={() => router.push(`/order/${g.myOrderId}`)} />
        </Card>
      ) : full ? <Notice kind="warn">{t("This shared order is full. You can start your own.")}</Notice> : (
        <Card style={{ gap: 10 }}>
          <Txt size={13} color={C.muted}>{t("Add your own items for {amount} or more and pay your own bill. Your neighbours see only how many homes joined.", { amount: rupee(g.minItems) })}</Txt>
          <Btn title={t(!loggedIn ? "Log in to join" : hasItems ? "Order with my cart" : "Add my items")} onPress={join} />
        </Card>
      )}

      {!full && (
        <Card style={{ gap: 10 }}>
          <Txt bold>{t("Tell your neighbours")}</Txt>
          <ShareTogether group={g} />
        </Card>
      )}

      {g.mine && (
        <Card style={{ gap: 10 }}>
          {ending ? (
            <>
              <Txt bold>{t("Close it now? Nobody can join after that, and the store starts packing.")}</Txt>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Btn small style={{ flex: 1 }} busy={busy} title={t("Yes, close it")} onPress={() => void end()} />
                <Btn small style={{ flex: 1 }} kind="plain" title={t("Keep it open")} onPress={() => setEnding(false)} />
              </View>
            </>
          ) : <Btn small kind="plain" title={t("Everyone is in? Close it now")} onPress={() => setEnding(true)} />}
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
        </Card>
      )}
    </Page>
  );
}
