import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, TextInput, View } from "react-native";
import { NeedLogin, StatusTag } from "@/components/account";
import { Hero } from "@/components/local";
import { Btn, Card, Chip, Field, Loading, Notice, Page, Radio, Sheet, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { whatsapp } from "@/lib/checkout";
import { RELATIONS, useFamily, type Family, type Member, type Relation } from "@/lib/family";
import { addressText, dateTime, rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { Address, Order } from "@/lib/types";

const TINT = ["#E0F2FE", C.mint] as const;
const number = (s: string) => s.replace(/\D/g, "");
/** An address without its id, as the family's home. */
const homeOf = ({ label, name, phone, line1, area, landmark, city, state, pincode }: Address) => ({ label, name, phone, line1, area, landmark, city, state, pincode });
const same = (a: Pick<Address, "line1" | "pincode"> | null, b: Address) => a?.line1 === b.line1 && a.pincode === b.pincode;

/** One account for the whole family: a shared address and wallet, with a monthly limit for each person. */
export default function FamilyScreen() {
  const t = useT();
  const { loggedIn, user } = useSession();
  const { family, error, load } = useFamily();
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("Family account")} />;
  return (
    <Page title={t("Family account")} onRefresh={load}>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {family ? <Mine family={family} /> : family === null && user ? <Start name={user.name ?? ""} phone={user.phone} /> : !error && <Loading />}
    </Page>
  );
}

function Start({ name: known, phone }: { name: string; phone: string }) {
  const t = useT();
  const change = useFamily((s) => s.change);
  const [family, setFamily] = useState(known ? `${known}'s family` : "");
  const [name, setName] = useState(known);
  const [code, setCode] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState({ create: "", join: "" });
  const good = [t("Everyone orders to the same home address"), t("One shared Pakkinti Wallet for payments and refunds"), t("See who ordered what, and set monthly limits for kids")];

  async function create() {
    setTried(true);
    if (family.trim().length < 2 || name.trim().length < 2) return;
    setBusy("create");
    const e = await change("/api/family", "POST", { name: family.trim(), myName: name.trim() });
    setBusy("");
    setError({ create: e, join: "" });
  }
  async function join() {
    setBusy("join");
    const e = await change("/api/family/join", "POST", { code: code.trim() });
    setBusy("");
    setError({ create: "", join: e });
    if (e) return;
    // The family's home becomes one of this person's addresses, and the wallet is now the shared one.
    const home = useFamily.getState().family?.homeAddress;
    if (home && !useSession.getState().addresses.some((a) => same(home, a))) await api("/api/me/addresses", { body: { ...home, landmark: home.landmark ?? "", isDefault: true } });
    void useSession.getState().refresh();
  }

  return (
    <>
      <Hero icon="👨‍👩‍👧" title={t("One account for the whole family")} tint={TINT}>
        <View style={{ gap: 5 }}>{good.map((x) => <Txt key={x} size={13}>✓ {x}</Txt>)}</View>
      </Hero>
      <Card style={{ gap: 12 }}>
        <Field label={t("Family name")} value={family} maxLength={60} onChangeText={setFamily} error={tried && family.trim().length < 2 ? t("Enter a family name") : undefined} />
        <Field label={t("Your name")} value={name} maxLength={60} onChangeText={setName} error={tried && name.trim().length < 2 ? t("Enter your name") : undefined} />
        {error.create ? <Notice kind="error">{t(error.create)}</Notice> : null}
        <Btn title={t("Create family account")} busy={busy === "create"} onPress={() => void create()} />
      </Card>
      <Card style={{ gap: 10 }}>
        <Txt size={16} heavy>{t("Have a family code?")}</Txt>
        <Txt size={13} color={C.muted}>{t("Ask the family owner to add your number {phone} first.", { phone: `+91 ${phone}` })}</Txt>
        <Field label={t("Family code")} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="PB-" autoCapitalize="characters" autoCorrect={false} maxLength={20} />
        {error.join ? <Notice kind="error">{t(error.join)}</Notice> : null}
        <Btn kind="soft" title={t("Join")} busy={busy === "join"} disabled={!code.trim()} onPress={() => void join()} />
      </Card>
    </>
  );
}

function Mine({ family: f }: { family: Family }) {
  const t = useT();
  const { user, addresses, refresh } = useSession();
  const change = useFamily((s) => s.change);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"add" | "leave" | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  useFocusEffect(useCallback(() => {
    void refresh();
    void api<{ orders: Order[] }>("/api/family/orders?limit=10").then((r) => r.ok && setOrders(r.data.orders));
  }, [refresh]));
  const run = async (path: string, method: string, body?: unknown) => setError(await change(path, method, body));
  const invite = t("Join our family on Pakkinti Basket so we can all order groceries from one account. Family code: {code}", { code: f.code });

  return (
    <>
      <Hero icon="👨‍👩‍👧" over={t("Your family")} title={f.name} text={t("{n} members · {amount} ordered this month", { n: f.members.length, amount: rupee(f.spentThisMonth) })} tint={TINT}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <View style={{ backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}><Txt size={15} heavy selectable accessibilityLabel={`${t("Family code")}: ${f.code}`}>{f.code}</Txt></View>
          <Btn small icon="logo-whatsapp" style={{ flexGrow: 1 }} title={t("Invite on WhatsApp")} onPress={() => void Linking.openURL(whatsapp(invite))} />
        </View>
      </Hero>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}

      <Card onPress={() => router.push("/wallet")}>
        <Txt bold>👛 {t("Shared Pakkinti Wallet")}</Txt>
        <Txt size={24} heavy>{rupee(user?.wallet ?? 0)}</Txt>
        <Txt size={12} color={C.muted}>{t("Everyone in the family pays from the same wallet.")}</Txt>
      </Card>

      <Card style={{ gap: 10 }}>
        <Txt bold>🏠 {t("Family home address")}</Txt>
        {!f.isOwner ? <Txt size={13} color={C.muted}>{f.homeAddress ? addressText(f.homeAddress) : t("The owner has not picked a home address yet.")}</Txt> : (
          <>
            {addresses.map((a) => {
              const on = same(f.homeAddress, a);
              return (
                <Pressable key={a.id} onPress={() => void run("/api/family", "PATCH", { homeAddress: homeOf(a) })} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flexDirection: "row", gap: 10 }}>
                  <Radio on={on} />
                  <View style={{ flex: 1 }}><Txt bold>{t(a.label)}</Txt><Txt size={13} color={C.muted}>{addressText(a)}</Txt></View>
                </Pressable>
              );
            })}
            {!addresses.length && <Btn small kind="soft" icon="add" title={t("Add a new address")} onPress={() => router.push("/address")} />}
          </>
        )}
      </Card>

      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
        <Txt size={18} heavy style={{ flex: 1 }}>{t("Members")}</Txt>
        {f.isOwner && <Btn small kind="soft" icon="add" title={t("Add member")} onPress={() => setSheet("add")} />}
      </View>
      {f.members.map((m) => (
        <MemberCard key={`${m.id}-${m.limit}`} member={m} me={m.id === f.me} edit={f.isOwner}
          onLimit={(limit) => void run(`/api/family/members/${m.id}`, "PATCH", { limit })}
          onRemove={() => void run(`/api/family/members/${m.id}`, "DELETE")} />
      ))}
      <Txt size={12} color={C.muted}>{t("Each person logs in on their own phone with the number added here, then joins with the family code.")}</Txt>

      {orders.length > 0 && <Txt size={18} heavy style={{ marginTop: 6 }}>{t("Family orders")}</Txt>}
      {orders.map((o) => (
        <Card key={o.id} style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold>👤 {t("Ordered by {name}", { name: o.orderedBy?.name ?? "" })}</Txt>
            <Txt size={12} color={C.muted}>#{o.id} · {dateTime(o.placedAt)}</Txt>
            <Txt size={13} numberOfLines={1}>{o.lines.map((l) => l.icon).join(" ")}</Txt>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}><Txt size={16} heavy>{rupee(o.total)}</Txt><StatusTag status={o.status} pickup={!!o.pickup} /></View>
        </Card>
      ))}

      <Btn kind="danger" title={t(f.isOwner ? "Delete family account" : "Leave family")} onPress={() => setSheet("leave")} />
      <Sheet open={sheet === "leave"} title={t(f.isOwner ? "Delete family account" : "Leave family")} onClose={() => setSheet(null)}>
        <Txt>{t(f.isOwner ? "Delete this family account? Orders stay in your history." : "Leave this family? You will use your own wallet again.")}</Txt>
        <Btn kind="danger" title={t(f.isOwner ? "Delete" : "Leave")} onPress={() => {
          setSheet(null);
          void run("/api/family/leave", "POST").then(refresh);
        }} />
        <Btn kind="plain" title={t("Cancel")} onPress={() => setSheet(null)} />
      </Sheet>
      {sheet === "add" && <AddMember onClose={() => setSheet(null)} />}
    </>
  );
}

function Tag({ text, warn }: { text: string; warn?: boolean }) {
  return <View style={{ backgroundColor: warn ? C.amberSoft : C.mint, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}><Txt size={11} bold color={warn ? C.amber : C.greenDark}>{text}</Txt></View>;
}

function MemberCard({ member: m, me, edit, onLimit, onRemove }: { member: Member; me: boolean; edit: boolean; onLimit: (n: number) => void; onRemove: () => void }) {
  const t = useT();
  const [limit, setLimit] = useState(m.limit ? String(m.limit) : "");
  return (
    <Card>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <Txt size={15} bold>{m.name}</Txt>
        <Txt color={C.muted}>· {t(m.relation)}</Txt>
        {m.owner && <Tag text={t("Owner")} />}
        {!m.joined && <Tag warn text={t("Not joined yet")} />}
        {me && <Tag text={t("This phone")} />}
      </View>
      <Txt size={13} color={C.muted}>+91 {m.phone}</Txt>
      <Txt size={13}>{t("{amount} this month", { amount: rupee(m.spent) })}{m.limit ? ` · ${t("limit {amount}", { amount: rupee(m.limit) })}` : ""}</Txt>
      {m.limit ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line, overflow: "hidden" }}>
          <View style={{ height: 6, width: `${Math.min(100, (m.spent / m.limit) * 100)}%`, backgroundColor: m.spent >= m.limit ? C.red : C.green }} />
        </View>
      ) : null}
      {edit && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Txt size={13} color={C.muted}>{t("Monthly limit ₹")}</Txt>
          <TextInput value={limit} onChangeText={(v) => setLimit(number(v))} keyboardType="number-pad" maxLength={6} placeholder={t("None")} placeholderTextColor="#94A69B" accessibilityLabel={t("Monthly limit for {name}", { name: m.name })}
            onBlur={() => Number(limit) !== (m.limit ?? 0) && onLimit(Number(limit))}
            style={{ width: 86, minHeight: 40, borderWidth: 1.5, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, fontSize: 15, color: C.ink }} />
          <View style={{ flex: 1 }} />
          {!m.owner && <Pressable onPress={onRemove} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${t("Remove")}: ${m.name}`}><Txt bold color={C.red}>{t("Remove")}</Txt></Pressable>}
        </View>
      )}
    </Card>
  );
}

function AddMember({ onClose }: { onClose: () => void }) {
  const t = useT();
  const change = useFamily((s) => s.change);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState<Relation>("Spouse");
  const [limit, setLimit] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const badPhone = !/^[6-9]\d{9}$/.test(phone);

  async function add() {
    setTried(true);
    if (name.trim().length < 2 || badPhone) return;
    setBusy(true);
    const e = await change("/api/family/members", "POST", { name: name.trim(), phone, relation, limit: Number(limit) || 0 });
    setBusy(false);
    if (e) setError(e);
    else onClose();
  }
  return (
    <Sheet open title={t("Add member")} onClose={onClose}>
      <Field label={t("Name")} value={name} maxLength={60} onChangeText={setName} error={tried && name.trim().length < 2 ? t("Enter a name") : undefined} />
      <Field label={t("Mobile number")} value={phone} keyboardType="number-pad" maxLength={10} onChangeText={(v) => setPhone(number(v))} error={tried && badPhone ? t("Enter a valid 10-digit mobile number") : undefined} />
      <Txt size={13} bold>{t("Relation")}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{RELATIONS.map((r) => <Chip key={r} title={t(r)} on={r === relation} onPress={() => setRelation(r)} />)}</View>
      <Field label={t("Monthly limit ₹ (optional)")} value={limit} keyboardType="number-pad" maxLength={6} onChangeText={(v) => setLimit(number(v))} />
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      <Btn title={t("Add member")} busy={busy} onPress={() => void add()} />
    </Sheet>
  );
}
