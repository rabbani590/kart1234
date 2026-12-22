// Run the store by voice: say it (or type it), check what was understood, confirm, done.
// The server reads the words (src/server/owner-voice.ts); nothing changes before "Yes, do it".
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { suggestEmojis } from "../emoji/emoji-library";
import { ago, rupee } from "../format";
import { useSession } from "../session";
import { canListen, hush, say, useListen, type SpeechLang } from "../speech";
import { plain } from "../storage";
import { c } from "../theme";
import { Button, Card, Chips, ErrorText, Field, Heading, Line, Loading, Note, Page, Pill, Row, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { OrderCard } from "./Orders";
import type { Category, Order } from "./types";

type AddItem = { type: "add-item"; name: string; unit: string; price: number | null; stock?: number | null; available?: boolean; section?: string; veg?: boolean | null; rx?: boolean | null; brand?: string; category?: string; subcategory?: string; icon?: string };
type Action =
  | AddItem
  | { type: "price"; productId: number; price: number | null; mrp?: number | null }
  | { type: "stock-set"; productId: number; qty: number | null }
  | { type: "stock-add"; productId: number; add: number }
  | { type: "available"; productId: number; on: boolean }
  | { type: "accept" | "preparing" | "ready"; orderIds: string[] }
  | { type: "reject"; orderId: string; reason: string }
  | { type: "add-section"; name: string }
  | { type: "store-open"; open: boolean };
type Now = { name: string; unit: string; icon: string; price: number; mrp: number; stock: number; counted: boolean };
type Choice = { title: string; detail?: string; warning?: string; now?: Now; action: Action };
type Plan = {
  kind: "answer" | "confirm" | "unknown";
  heard: string;
  say: string;
  choices?: Choice[];
  mustPick?: boolean;
  orders?: Order[];
  items?: Now[];
  lines?: { k: string; v: string }[];
  sections?: string[];
  categories?: Category[];
};
type Home = { examples: string[]; hints: string[]; log: { id: string; at: number; by: string; heard: string; say: string }[] };
type Done = { id: string; say: string; undo?: Action };

const NONE: string[] = [];
const MUTE = "kart-partner-voice-quiet";
const REASONS = ["Item not available", "Store is too busy", "Store is closing", "Can't deliver there"];
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 6);
const number = (s: string) => (digits(s) === "" ? null : Number(digits(s)));
const YES = /^(yes|yeah|yep|ok|okay|confirm|do it|yes do it|correct|avunu|sare|haan|ha|అవును|సరే|ఓకే)$/i;
const NO = /^(no|nope|cancel|stop|don't|dont|wrong|vaddu|వద్దు|కాదు)$/i;
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function Voice({ onChange }: { onChange: () => void }) {
  const { call } = useSession();
  const { error: failed, setError: setFailed, run } = useAction();
  const { data: home, error: loadError, reload } = useLoad<Home>("/api/owner/voice");
  const [lang, setLang] = useState<SpeechLang>("en-IN");
  const [quiet, setQuiet] = useState(false);
  const [typed, setTyped] = useState("");
  const [thinking, setThinking] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [action, setAction] = useState<Action | null>(null); // the picked choice, with the owner's corrections
  const [requestId, setRequestId] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [supported] = useState(canListen);

  useEffect(() => {
    void plain.get(MUTE).then((v) => setQuiet(v === "1"));
  }, []);
  const speak = (text: string) => {
    if (!quiet) void say(text);
  };
  const toggleQuiet = () => {
    if (!quiet) hush();
    void plain.set(MUTE, quiet ? "0" : "1");
    setQuiet(!quiet);
  };

  const pick = (p: Plan, i: number) => {
    const a = p.choices![i].action;
    setPicked(i);
    setAction(a.type === "add-item" ? { ...a, icon: suggestEmojis(a.name, 1)[0] } : a);
    setRequestId(newId());
  };
  const clear = () => {
    setPlan(null);
    setPicked(null);
    setAction(null);
  };

  const missing = action ? missingIn(action, plan?.choices?.[picked ?? 0]?.now) : [];
  const understand = async (texts: string[]) => {
    if (thinking) return;
    // "Yes" and "no" answer the question on the screen.
    if (plan?.kind === "confirm") {
      if (texts.some((t) => NO.test(t))) return clear();
      if (texts.some((t) => YES.test(t))) {
        if (action && !missing.length) return confirm();
        return speak(action ? `Please fill in the ${missing[0]} first.` : "Please choose one first.");
      }
    }
    setThinking(true);
    setDone(null);
    clear();
    await run(async () => {
      const p = await call<Plan>("POST", "/api/owner/voice", { texts });
      setPlan(p);
      listen.setHeard(p.heard);
      if (p.kind === "confirm" && !p.mustPick) pick(p, 0);
      speak(p.say);
    });
    setThinking(false);
  };
  const listen = useListen(lang, home?.hints ?? NONE, (texts) => void understand(texts));

  const send = async (a: Action, id: string, heard: string) => {
    let result: Done | undefined;
    const ok = await run(async () => void (result = await call<Done>("POST", "/api/owner/voice/run", { action: a, heard, requestId: id })));
    if (!ok || !result) return;
    clear();
    setDone(result);
    speak(result.say);
    onChange();
    await reload();
  };
  const confirm = async () => {
    if (action && plan) await send(action, requestId, plan.heard);
  };
  const submit = async () => {
    const text = typed.trim();
    if (!text) return;
    setTyped("");
    listen.setError("");
    listen.setHeard(text);
    await understand([text]);
  };

  const size = plan ? 60 : 96; // smaller once there is something to confirm, so the buttons fit on the screen
  return (
    <Page
      title="Voice"
      back
      right={
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: !quiet }} accessibilityLabel="Read answers aloud" onPress={toggleQuiet} hitSlop={12}>
          <Text style={{ fontSize: 22 }}>{quiet ? "🔇" : "🔊"}</Text>
        </Pressable>
      }
    >
      <Card style={{ alignItems: "center", paddingVertical: plan ? 10 : 20 }}>
        {supported ? (
          <>
            {!plan && <Chips value={lang} onChange={setLang} options={[{ key: "en-IN", label: "English" }, { key: "te-IN", label: "తెలుగు" }]} />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={listen.listening ? "Stop listening" : "Speak a command"}
              onPress={() => {
                setFailed("");
                void listen.toggle();
              }}
              style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", marginVertical: plan ? 0 : 8, backgroundColor: listen.listening ? c.red : c.green, opacity: pressed ? 0.7 : 1 })}
            >
              <Text style={{ fontSize: size * 0.42, color: c.white }}>{listen.listening ? "■" : "🎤"}</Text>
            </Pressable>
          </>
        ) : (
          <T center muted>This phone or browser can't listen. Type the command instead.</T>
        )}
        <T center bold={!!listen.heard} muted={!listen.heard}>{listen.heard ? `“${listen.heard}”` : listen.listening ? "Listening…" : supported ? "Tap and say what you want to do" : ""}</T>
      </Card>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="Or type it, or correct it" placeholder="tomato price 40" value={typed} onChangeText={setTyped} onSubmitEditing={() => void submit()} returnKeyType="go" autoCorrect={false} maxLength={300} /></View>
        <Button kind="plain" label="Go" disabled={!typed.trim() || thinking} onPress={submit} />
      </Row>
      {!!listen.heard && !typed && !listen.listening && !thinking && (
        <Pressable accessibilityRole="button" onPress={() => setTyped(listen.heard)} hitSlop={8}><T small bold color={c.greenDark}>✏️ Not what I said: correct the words</T></Pressable>
      )}
      <ErrorText text={failed || listen.error || loadError} />
      {thinking && <Loading />}

      {done && (
        <Card style={{ backgroundColor: c.mint, borderColor: c.green }}>
          <T bold color={c.greenDark}>✓ {done.say}</T>
          {done.undo && <Button kind="plain" label="Undo" onPress={() => send(done.undo!, newId(), `Undo: ${done.say}`.slice(0, 300))} />}
        </Card>
      )}

      {plan && plan.kind !== "confirm" && (
        <>
          <Note tone={plan.kind === "unknown" ? "warn" : "good"}>{plan.say}</Note>
          {!!plan.lines?.length && <Card>{plan.lines.map((l) => <Line key={l.k} k={l.k} v={l.v} />)}</Card>}
          {plan.items?.map((p, i) => <ItemLine key={i} p={p} />)}
          {plan.orders?.map((o) => (
            <OrderCard
              key={o.id}
              o={o}
              onChange={async () => {
                onChange();
                const fresh = await call<{ order: Order }>("GET", `/api/owner/orders/${o.id}`).catch(() => null);
                if (fresh) setPlan((p) => p && { ...p, orders: p.orders?.map((x) => (x.id === o.id ? fresh.order : x)) });
              }}
            />
          ))}
        </>
      )}

      {plan?.kind === "confirm" && (
        <Card style={{ borderColor: c.green, borderWidth: 2 }}>
          <T bold size={17}>{plan.say}</T>
          {plan.choices!.map((x, i) => {
            const on = i === picked;
            const only = plan.choices!.length === 1;
            return (
              <Pressable
                key={i}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                disabled={only}
                onPress={() => pick(plan, i)}
                style={{ borderWidth: only ? 0 : 1.5, borderColor: on ? c.green : c.line, backgroundColor: on && !only ? c.mint : c.white, borderRadius: 12, padding: only ? 0 : 12 }}
              >
                <T bold>{only ? "" : on ? "● " : "○ "}{x.now ? `${x.now.icon} ` : ""}{x.title}</T>
                {x.detail && <T color={c.greenDark} bold size={only ? 18 : 15}>{x.detail}</T>}
                {x.warning && <T small bold color={c.warn}>⚠️ {x.warning}</T>}
              </Pressable>
            );
          })}
          {action && <Correct key={picked} action={action} now={plan.choices![picked!].now} plan={plan} onChange={setAction} />}
          {action && missing.length > 0 && <T small muted center>Still needed: {missing.join(", ")}</T>}
          <Button big label={action?.type === "reject" ? "Yes, reject it" : "Yes, do it"} kind={action?.type === "reject" ? "danger" : "main"} disabled={!action || missing.length > 0} onPress={confirm} />
          <Button kind="plain" label="No, cancel" onPress={clear} />
        </Card>
      )}

      {!plan && !thinking && home && (
        <>
          <Heading>Try saying</Heading>
          <View style={{ gap: 8 }}>
            {home.examples.map((x) => (
              <Pressable key={x} accessibilityRole="button" accessibilityLabel={`Use: ${x}`} onPress={() => setTyped(x)} style={{ backgroundColor: c.white, borderRadius: 12, borderWidth: 1, borderColor: c.line, padding: 12 }}>
                <T>“{x}”</T>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {!!home?.log.length && !plan && (
        <>
          <Heading>Changed by voice</Heading>
          <Card>
            {home.log.slice(0, 15).map((e) => (
              <View key={e.id} style={{ paddingVertical: 4 }}>
                <T>{e.say}</T>
                <T small muted>{ago(e.at)} · {e.by}{e.heard ? ` · “${e.heard}”` : ""}</T>
              </View>
            ))}
          </Card>
        </>
      )}
    </Page>
  );
}

const ItemLine = ({ p }: { p: Now }) => (
  <Card>
    <Row>
      <T size={26}>{p.icon}</T>
      <View style={{ flex: 1 }}>
        <T bold>{p.name}</T>
        <T small muted>{p.unit} · {rupee(p.price)}</T>
      </View>
      {p.counted ? <Pill text={p.stock <= 0 ? "Out of stock" : `${p.stock} left`} tone={p.stock <= 0 ? "bad" : p.stock <= 5 ? "warn" : "good"} /> : <Pill text={p.stock > 0 ? "Available" : "Sold out"} tone={p.stock > 0 ? "good" : "bad"} />}
    </Row>
  </Card>
);

/** What still has to be filled in before it can be done. */
function missingIn(a: Action, now?: Now): string[] {
  const need = (...x: (string | false | null | undefined)[]) => x.filter((s): s is string => !!s);
  switch (a.type) {
    case "add-item":
      return need(
        !a.name.trim() && "name",
        !a.unit.trim() && "size",
        !a.price && "price",
        a.available === undefined && a.stock == null && "stock",
        "section" in a && !a.section?.trim() && "category",
        "veg" in a && a.veg == null && "veg or non-veg",
        "rx" in a && a.rx == null && "prescription",
        "brand" in a && !a.brand?.trim() && "brand",
        "category" in a && !a.category && "category",
        "category" in a && !!a.category && !a.subcategory && "kind",
      );
    case "price":
      return need(!a.price && "price", mrpNeeded(a, now) && (a.mrp ?? 0) < (a.price ?? 0) && "new MRP");
    case "stock-set":
      return need(a.qty == null && "stock");
    case "reject":
      return need(!a.reason.trim() && "reason");
    default:
      return [];
  }
}
/** An item whose MRP is printed above its price can't cost more than that. Without one, the server moves both. */
const mrpNeeded = (a: { price: number | null }, now?: Now) => !!now && now.mrp !== now.price && (a.price ?? 0) > now.mrp;

/** The fields of a change, to put right what was heard wrong. */
function Correct({ action: a, now, plan, onChange }: { action: Action; now?: Now; plan: Plan; onChange: (a: Action) => void }) {
  if (a.type === "price")
    return (
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="New price ₹" inputMode="numeric" value={a.price === null ? "" : String(a.price)} onChangeText={(v) => onChange({ ...a, price: number(v) })} /></View>
        {mrpNeeded(a, now) && <View style={{ flex: 1 }}><Field label="New MRP ₹" inputMode="numeric" value={a.mrp ? String(a.mrp) : ""} onChangeText={(v) => onChange({ ...a, mrp: number(v) })} /></View>}
      </Row>
    );
  if (a.type === "stock-set") return <Field label="In stock now" placeholder="How many?" inputMode="numeric" value={a.qty === null ? "" : String(a.qty)} onChangeText={(v) => onChange({ ...a, qty: number(v.slice(0, 5)) })} />;
  if (a.type === "stock-add") return <Field label={a.add < 0 ? "Take off" : "Add"} inputMode="numeric" value={a.add ? String(Math.abs(a.add)) : ""} onChangeText={(v) => onChange({ ...a, add: (a.add < 0 ? -1 : 1) * (number(v.slice(0, 5)) ?? 0) })} />;
  if (a.type === "reject")
    return (
      <>
        <T small bold>Why? The customer sees this.</T>
        <Chips value={a.reason} onChange={(reason) => onChange({ ...a, reason })} options={REASONS.map((r) => ({ key: r, label: r }))} />
        <Field placeholder="Or type a reason" value={a.reason} onChangeText={(reason) => onChange({ ...a, reason })} maxLength={120} />
      </>
    );
  if (a.type === "add-section") return <Field label="Name" value={a.name} onChangeText={(name) => onChange({ ...a, name })} maxLength={40} />;
  if (a.type !== "add-item") return null;
  const subs = plan.categories?.find((x) => x.slug === a.category)?.subcategories ?? [];
  return (
    <>
      <Field label="Name" value={a.name} onChangeText={(name) => onChange({ ...a, name, icon: suggestEmojis(name, 1)[0] })} maxLength={80} />
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="Size" placeholder="1 kg" value={a.unit} onChangeText={(unit) => onChange({ ...a, unit })} maxLength={30} /></View>
        <View style={{ flex: 1 }}><Field label="Price ₹" inputMode="numeric" value={a.price === null ? "" : String(a.price)} onChangeText={(v) => onChange({ ...a, price: number(v) })} /></View>
        {a.available === undefined && <View style={{ flex: 1 }}><Field label="In stock now" inputMode="numeric" value={a.stock == null ? "" : String(a.stock)} onChangeText={(v) => onChange({ ...a, stock: number(v.slice(0, 5)) })} /></View>}
      </Row>
      {"veg" in a && (
        <>
          <T small bold>Veg or non-veg?</T>
          <Chips value={a.veg == null ? "" : a.veg ? "yes" : "no"} onChange={(v) => onChange({ ...a, veg: v === "yes" })} options={[{ key: "yes", label: "🟢 Veg" }, { key: "no", label: "🔴 Non-veg" }]} />
        </>
      )}
      {"rx" in a && (
        <>
          <T small bold>Does it need a doctor's prescription?</T>
          <Chips value={a.rx == null ? "" : a.rx ? "yes" : "no"} onChange={(v) => onChange({ ...a, rx: v === "yes" })} options={[{ key: "no", label: "No" }, { key: "yes", label: "Yes, not sold online" }]} />
        </>
      )}
      {"section" in a && (
        <>
          <T small bold>Category</T>
          <Chips value={a.section ?? ""} onChange={(section) => onChange({ ...a, section })} options={(plan.sections ?? []).map((x) => ({ key: x, label: x }))} />
        </>
      )}
      {"brand" in a && <Field label="Brand" value={a.brand} onChangeText={(brand) => onChange({ ...a, brand })} maxLength={60} />}
      {plan.categories && (
        <>
          <T small bold>Category</T>
          <Chips value={a.category ?? ""} onChange={(category) => onChange({ ...a, category, subcategory: "" })} options={plan.categories.map((x) => ({ key: x.slug, label: `${x.icon} ${x.name}` }))} />
          {subs.length > 0 && <Chips value={a.subcategory ?? ""} onChange={(subcategory) => onChange({ ...a, subcategory })} options={subs.map((x) => ({ key: x, label: x }))} />}
        </>
      )}
    </>
  );
}
