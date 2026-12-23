import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Share, View } from "react-native";
import { Btn, Card, Chip, Emoji, Empty, Field, Loading, Notice, Page, Radio, Txt } from "@/components/ui";
import { api, type ApiResult } from "@/lib/api";
import { useCheckout, whatsapp } from "@/lib/checkout";
import { addressText, rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { chooseFor, clock, LUNCH_MINUTES, useLunch } from "@/lib/lunch";
import { useOrders } from "@/lib/orders";
import { defaultAddress, useSession } from "@/lib/session";
import { areaFor, useArea, useShop } from "@/lib/shop";
import { useShops } from "@/lib/shops";
import { C } from "@/lib/theme";
import type { Lunch } from "@/lib/types";

const REFRESH_MS = 10_000;
const clean = (v?: string) => (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

/** Office group lunch: ?code= one lunch, ?shop= starting one there, nothing: mine, and how it works. */
export default function LunchScreen() {
  const p = useLocalSearchParams<{ code?: string; shop?: string }>();
  const [code, shop] = [clean(p.code), clean(p.shop)];
  if (code) return <OneLunch key={code} code={code} />;
  if (shop) return <StartLunch shopId={shop} />;
  return <MyLunches />;
}

function Steps() {
  const t = useT();
  const steps = [t("Pick a restaurant and share the link with your office."), t("Everyone chooses their own dish on their own phone."), t("You place one order and pay at the door. The app shows each person's part.")];
  return (
    <View style={{ gap: 8 }}>
      {steps.map((s, i) => (
        <View key={s} style={{ flexDirection: "row", gap: 10 }}>
          <Txt heavy color={C.greenDark}>{i + 1}.</Txt>
          <Txt style={{ flex: 1 }}>{s}</Txt>
        </View>
      ))}
    </View>
  );
}

function MyLunches() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [list, setList] = useState<Lunch[]>([]);
  useFocusEffect(useCallback(() => {
    if (loggedIn) void api<{ lunches: Lunch[] }>("/api/lunch").then((r) => r.ok && setList(r.data.lunches));
  }, [loggedIn]));
  return (
    <Page title={t("Office group lunch")}>
      {list.map((l) => (
        <Card key={l.code} onPress={() => router.push(`/lunch?code=${l.code}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Emoji size={28}>🍱</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold>{l.shop.name}</Txt>
            <Status l={l} />
          </View>
        </Card>
      ))}
      <Card style={{ gap: 12 }}>
        <Txt size={16} heavy>{t("Share a link. Everyone picks their own dish, in one order.")}</Txt>
        <Steps />
        <Btn title={t("Choose a restaurant")} onPress={() => router.push("/shops")} />
      </Card>
      <JoinByCode />
    </Page>
  );
}

/** The link opens the website, so someone who wants to choose here types the code at its end. */
function JoinByCode() {
  const t = useT();
  const [code, setCode] = useState("");
  return (
    <Card style={{ gap: 10 }}>
      <Field label={t("Got a lunch link? Type or paste it here")} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} />
      <Btn kind="soft" title={t("Open the lunch")} disabled={!clean(code.split("code=").pop())} onPress={() => router.push(`/lunch?code=${clean(code.split("code=").pop())}`)} />
    </Card>
  );
}

function StartLunch({ shopId }: { shopId: string }) {
  const t = useT();
  const area = useArea();
  const loggedIn = useSession((s) => s.loggedIn);
  const shop = useShops((s) => s.pages[shopId]?.shop);
  const [minutes, setMinutes] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    if (!loggedIn) return router.push("/login");
    setBusy(true);
    const r = await api<{ lunch: Lunch }>("/api/lunch", { body: { shopId, areaId: area?.id ?? "", minutes } });
    setBusy(false);
    if (r.ok) router.replace(`/lunch?code=${r.data.lunch.code}`);
    else setError(r.error);
  }
  return (
    <Page title={t("Office group lunch")} sub={shop?.name} footer={<>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      <Btn title={loggedIn ? t("Start the lunch") : t("Log in or sign up")} busy={busy} onPress={() => void start()} />
    </>}>
      <Card><Steps /></Card>
      <Card style={{ gap: 10 }}>
        <Txt bold>{t("How long can people choose?")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {LUNCH_MINUTES.map((n) => <Chip key={n} title={n < 60 ? t("{n} minutes", { n }) : n === 60 ? t("1 hour") : t("2 hours")} on={minutes === n} onPress={() => setMinutes(n)} />)}
        </View>
        <Txt size={12} color={C.muted}>{t("Delivery to {area}. You can order before the time is over too.", { area: t(area?.name ?? "") })}</Txt>
      </Card>
    </Page>
  );
}

function Status({ l }: { l: Lunch }) {
  const t = useT();
  const at = l.order?.status;
  const text = l.status === "ordered"
    ? at === "picking" ? t("The food is being made") : at === "packed" ? t("The food is packed") : at === "out" ? t("The food is on the way") : at === "delivered" ? t("Delivered") : at === "cancelled" ? t("The order was cancelled") : t("The restaurant has the order")
    : l.status === "cancelled" ? t("This lunch was called off.")
    : l.status === "closed" ? (l.mine ? t("The time to choose is over. You can order now.") : t("The time to choose is over."))
    : t("Choose before {time}", { time: clock(l.closesAt) });
  return <Txt size={13} bold color={C.greenDark}>{text}</Txt>;
}

function Dishes({ lines }: { lines: Lunch["picks"][number]["lines"] }) {
  const t = useT();
  const unit = useUnit();
  return (
    <View style={{ gap: 3 }}>
      {lines.map((x) => (
        <View key={x.productId} style={{ flexDirection: "row", gap: 8 }}>
          <Txt size={13} style={{ flex: 1 }}>{x.qty} × {t(x.name)}, {unit(x.unit)}{x.gone ? <Txt size={13} bold color={C.red}> · {t("Sold out")}</Txt> : null}</Txt>
          <Txt size={13}>{rupee(x.price * x.qty)}</Txt>
        </View>
      ))}
    </View>
  );
}

function OneLunch({ code }: { code: string }) {
  const t = useT();
  const { loggedIn, addresses } = useSession();
  const { config, areaId: here } = useShop();
  const { addressId, pickAddress } = useCheckout();
  const [l, setLunch] = useState<Lunch | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [callOff, setCallOff] = useState(false);
  const address = addresses.find((a) => a.id === addressId) ?? defaultAddress(addresses);
  const area = address && config ? areaFor(config.serviceAreas, address, here) : undefined;
  const areaId = area?.id;
  const path = `/api/lunch/${code}`;

  const load = useCallback(async () => {
    const r = await api<{ lunch: Lunch }>(`${path}${areaId ? `?areaId=${encodeURIComponent(areaId)}` : ""}`);
    if (r.ok) setLunch(r.data.lunch);
    else if (r.status === 404) setMissing(true);
    else setError(r.error);
  }, [path, areaId]);
  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]));
  useEffect(() => {
    if (loggedIn) void load(); // someone who just logged in sees their own dishes
  }, [loggedIn, load]);

  /** Runs a change and shows the lunch as it is after it. */
  async function run(request: Promise<ApiResult<{ lunch: Lunch }>>) {
    setBusy(true);
    setError("");
    const r = await request;
    if (r.ok) setLunch(r.data.lunch);
    else {
      await load();
      setError(r.error);
    }
    setBusy(false);
    return r.ok;
  }

  const title = t("Office group lunch");
  if (missing) return <Page title={title}><Empty icon="🍱" title={t("This lunch was not found. Ask for the link again.")} action={t("See other shops")} onAction={() => router.replace("/shops")} /></Page>;
  if (!l) return <Page title={title}>{error ? <Empty icon="🍱" title={t(error)} action={t("Try again")} onAction={() => { setError(""); void load(); }} /> : <Loading />}</Page>;

  const mine = l.picks.find((p) => p.me);
  const live = l.status === "open" || l.status === "closed";
  const invite = `${t("Lunch from {shop}. Choose your dish before {time}:", { shop: l.shop.name, time: clock(l.closesAt) })} ${l.link}`;
  const b = l.bill;

  async function choose() {
    if (!loggedIn) return router.push("/login");
    if (!l!.myName && !name.trim()) return setError("Type your name, so the restaurant can write it on your box.");
    setBusy(true);
    await chooseFor(l!, name.trim());
    setBusy(false);
    router.push(`/shop/${l!.shop.id}`);
  }
  async function place() {
    if (!address || !b) return;
    const placed = await run(api(`${path}/order`, { body: { addressId: address.id, areaId, expectedTotal: b.total, ...(note.trim() ? { note: note.trim() } : {}) } }));
    if (placed) void useOrders.getState().load();
  }

  return (
    <Page title={title} sub={l.shop.name} onRefresh={load}>
      <Card style={{ backgroundColor: C.mint, gap: 6 }}>
        <Txt size={13} bold color={C.greenDark}>{l.mine ? t("Your group lunch") : l.startedBy ? t("{name}'s group lunch", { name: l.startedBy }) : t("Group lunch")}</Txt>
        <Txt size={20} heavy>{l.shop.icon} {l.shop.name}</Txt>
        <Status l={l} />
        <Txt size={13} color={C.muted}>{l.people === 1 ? t("1 person has chosen") : t("{n} people have chosen", { n: l.people })}</Txt>
        {l.mine && live && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
            <Btn small icon="logo-whatsapp" title={t("Share on WhatsApp")} onPress={() => void Linking.openURL(whatsapp(invite))} />
            <Btn small kind="plain" title={t("Share another way")} onPress={() => void Share.share({ message: invite }).catch(() => {})} />
            <Btn small kind="plain" title={t("15 more minutes")} disabled={busy} onPress={() => void run(api(`${path}/more-time`, { method: "POST" }))} />
          </View>
        )}
      </Card>

      {l.order && (
        <Card style={{ gap: 8 }}>
          {l.order.pay !== null && <Txt size={17} heavy>{l.mine ? t("Your own part: {amount}", { amount: rupee(l.order.pay) }) : t("Give {amount} to {name}", { amount: rupee(l.order.pay), name: l.startedBy ?? t("the person who ordered") })}</Txt>}
          {!l.mine && <Txt size={13} color={C.muted}>{t("Your dishes and an equal part of the delivery and fees.")}</Txt>}
          {l.order.id && <Btn title={t("See the order and everyone's part")} onPress={() => router.push(`/order/${l.order!.id}`)} />}
        </Card>
      )}

      {(mine || l.status === "open") && !(l.mine && l.status === "ordered") && (
        <Card style={{ gap: 10 }}>
          <Txt size={16} heavy>{t("Your dishes")}</Txt>
          {mine && <Dishes lines={mine.lines} />}
          {l.status === "open" && (
            <>
              {loggedIn && !l.myName && <Field label={t("Your name")} value={name} maxLength={60} onChangeText={(v) => { setName(v); setError(""); }} />}
              <Btn title={!loggedIn ? t("Log in to choose your dish") : mine ? t("Change my dishes") : t("Choose my dishes")} busy={busy} onPress={() => void choose()} />
              {!mine && !l.mine && <Txt size={13} color={C.muted}>{t("You pay nothing here. {name} orders for everyone, and the app shows your part.", { name: l.startedBy ?? t("The person who started it") })}</Txt>}
              {mine && <Btn small kind="plain" title={t("Take my dishes off")} disabled={busy} onPress={() => { useLunch.getState().setActive(null); void run(api(`${path}/picks`, { method: "DELETE" })); }} />}
            </>
          )}
        </Card>
      )}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}

      {l.mine && live && l.people > 0 && (
        <>
          <Card style={{ gap: 14 }}>
            <Txt size={16} heavy>{t("Everyone's dishes")}</Txt>
            {l.picks.map((p) => (
              <View key={p.id} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Txt bold style={{ flex: 1 }}>{p.name}</Txt>
                  <Txt bold>{rupee(p.subtotal)}</Txt>
                  {!p.me && <Btn small kind="danger" title={t("Remove")} disabled={busy} onPress={() => void run(api(`${path}/picks?person=${encodeURIComponent(p.id)}`, { method: "DELETE" }))} />}
                </View>
                <Dishes lines={p.lines} />
              </View>
            ))}
          </Card>
          <Card style={{ gap: 10 }}>
            <Txt size={16} heavy>{t("Delivery address")}</Txt>
            {addresses.map((a) => (
              <Card key={a.id} onPress={() => pickAddress(a.id)} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                <Radio on={a.id === address?.id} />
                <View style={{ flex: 1 }}>
                  <Txt bold>{t(a.label)}</Txt>
                  <Txt size={12} color={C.muted}>{addressText(a)}</Txt>
                </View>
              </Card>
            ))}
            <Btn small kind="soft" icon="add" title={t("Add a new address")} onPress={() => router.push("/address")} />
          </Card>
          <Card style={{ gap: 8 }}>
            <Field label={t("Note for the restaurant or rider")} value={note} maxLength={120} onChangeText={setNote} />
            {b && (
              <>
                <Row k={t("Items total")} v={rupee(b.subtotal)} />
                <Row k={t("Delivery fee")} v={b.delivery ? rupee(b.delivery) : t("FREE")} />
                {b.fees.map((f) => <Row key={f.key} k={t(f.label)} v={rupee(f.amount)} />)}
                <Row bold k={t("To pay")} v={rupee(b.total)} />
              </>
            )}
            <Txt size={13} color={C.muted}>{t("You pay cash or UPI at the door. Others give you their part.")}</Txt>
            {address && !area ? <Notice kind="error">{t("We don't deliver to this address yet.")}</Notice> : l.problem ? <Notice kind="error">{t(l.problem)}</Notice> : null}
            <Btn title={!address ? t("Add a new address") : b ? t("Order for everyone · {amount}", { amount: rupee(b.total) }) : t("Order for everyone")} busy={busy} disabled={!!address && (!area || !b || !!l.problem)}
              onPress={() => (address ? void place() : router.push("/address"))} />
          </Card>
        </>
      )}

      {l.mine && live && (callOff ? (
        <Card style={{ gap: 10 }}>
          <Txt bold>{t("Call off this lunch? Everyone's choices will be gone.")}</Txt>
          <Btn kind="danger" title={t("Yes, call it off")} busy={busy} onPress={() => void run(api(`${path}/cancel`, { method: "POST" }))} />
          <Btn kind="plain" title={t("Keep it")} onPress={() => setCallOff(false)} />
        </Card>
      ) : <Btn small kind="danger" title={t("Call off this lunch")} onPress={() => setCallOff(true)} />)}
      {l.mine && !live && <Btn kind="plain" title={t("Start another lunch")} onPress={() => router.replace("/shops")} />}
    </Page>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Txt bold={bold} color={bold ? C.ink : C.muted}>{k}</Txt>
      <Txt bold={bold}>{v}</Txt>
    </View>
  );
}
