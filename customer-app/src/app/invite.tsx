import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Btn, Card, Emoji, Empty, Field, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { whatsapp } from "@/lib/checkout";
import { rupee } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

/** GET /api/me/referral */
type Mine = {
  on: boolean;
  code: string | null;
  link: string | null;
  referrerReward?: number;
  friendReward?: number;
  minOrder?: number;
  friends: { joinedAt: number; rewardedAt: number | null; reward: number }[];
  earned: number;
  joined: { rewardedAt: number | null; reward: number; minOrder: number } | null;
  canJoin: boolean;
};

export default function Invite() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const given = (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { loggedIn, refresh } = useSession();
  const offer = useShop((s) => s.config?.promotions?.referral);
  const [m, setM] = useState<Mine | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await api<Mine>("/api/me/referral");
    if (r.ok) setM(r.data);
    setError(r.ok ? "" : r.error);
    void refresh(); // a reward may have reached the wallet
  }, [refresh]);
  useEffect(() => {
    if (loggedIn) void load();
  }, [loggedIn, load]);

  const title = t("Invite friends");
  const none = <Empty icon="🎁" title={t("There is no invite offer right now.")} />;
  if (!loggedIn) {
    return (
      <Page title={title}>
        {offer ? (
          <Card style={{ alignItems: "center", gap: 10 }}>
            <Emoji size={50}>🎁</Emoji>
            <Txt size={17} heavy center>{given && offer.friendReward ? t("Your friend invited you. Get {amount} in your wallet!", { amount: rupee(offer.friendReward) }) : t("Invite friends and earn rewards")}</Txt>
            {given ? <First minOrder={offer.minOrder} /> : null}
            <Btn title={t("Log in or sign up")} onPress={() => router.push("/login")} style={{ alignSelf: "stretch" }} />
          </Card>
        ) : none}
      </Page>
    );
  }
  if (!m) return <Page title={title}>{error ? <Empty icon="🎁" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />}</Page>;
  if (!m.on && !m.friends.length && !m.joined) return <Page title={title} onRefresh={load}>{none}</Page>;

  return (
    <Page title={title} onRefresh={load}>
      {error ? <Notice kind="warn">{t(error)}</Notice> : null}
      {m.joined && (
        <Card style={{ backgroundColor: C.mint }}>
          <Txt bold color={C.greenDeep}>
            {!m.joined.reward ? t("You joined with a friend's code.")
              : m.joined.rewardedAt ? t("Your welcome reward of {amount} is in your wallet.", { amount: rupee(m.joined.reward) })
              : t("You get {amount} in your wallet when your first order is delivered.", { amount: rupee(m.joined.reward) })}
          </Txt>
          {!m.joined.rewardedAt && <First minOrder={m.joined.minOrder} />}
        </Card>
      )}
      {m.canJoin && <JoinForm given={given} reward={m.friendReward ?? 0} minOrder={m.minOrder ?? 0} onJoined={setM} />}
      {given && m.on && !m.canJoin && !m.joined && given !== m.code ? <Notice kind="warn">{t("Invite codes are for new customers, before their first order.")}</Notice> : null}
      {m.code && m.link && <Share m={m} code={m.code} link={m.link} />}
      {m.friends.length > 0 && (
        <Card style={{ gap: 8 }}>
          <Txt size={16} heavy>{t("Friends who joined")}</Txt>
          <Txt size={13} color={C.muted}>{t("You have earned {amount} so far.", { amount: rupee(m.earned) })}</Txt>
          {m.friends.map((f, i) => (
            <View key={`${f.joinedAt}-${i}`} style={{ flexDirection: "row", gap: 10, borderTopWidth: 1, borderColor: C.line, paddingTop: 8 }}>
              <Txt>{new Date(f.joinedAt).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short" })}</Txt>
              <Txt size={13} color={C.muted} style={{ flex: 1, textAlign: "right" }}>{!f.rewardedAt ? t("Waiting for their first order") : f.reward ? t("{amount} added", { amount: rupee(f.reward) }) : t("First order delivered")}</Txt>
            </View>
          ))}
        </Card>
      )}
    </Page>
  );
}

function First({ minOrder }: { minOrder: number }) {
  const t = useT();
  return minOrder ? <Txt size={13} color={C.muted}>{t("The first order must be {amount} or more.", { amount: rupee(minOrder) })}</Txt> : null;
}

function JoinForm({ given, reward, minOrder, onJoined }: { given: string; reward: number; minOrder: number; onJoined: (m: Mine) => void }) {
  const t = useT();
  const [code, setCode] = useState(given);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function join() {
    setBusy(true);
    const r = await api<Mine>("/api/me/referral", { body: { code } });
    setBusy(false);
    if (r.ok) onJoined(r.data);
    else setError(r.error);
  }
  return (
    <Card style={{ gap: 10 }}>
      <Txt size={16} heavy>{t("Did a friend invite you?")}</Txt>
      <Txt size={13} color={C.muted}>{reward ? t("Enter their code and get {amount} in your wallet when your first order is delivered.", { amount: rupee(reward) }) : t("Enter their code before your first order.")}</Txt>
      <First minOrder={minOrder} />
      <Field label={t("Invite code")} value={code} maxLength={12} autoCapitalize="characters" autoCorrect={false} error={error ? t(error) : undefined} onChangeText={(v) => {
        setCode(v.toUpperCase().trim());
        setError("");
      }} />
      <Btn title={t("Use code")} busy={busy} disabled={!code} onPress={() => void join()} />
    </Card>
  );
}

function Share({ m, code, link }: { m: Mine; code: string; link: string }) {
  const t = useT();
  const mine = m.referrerReward ?? 0;
  const theirs = m.friendReward ?? 0;
  const text = `${theirs ? t("Shop on Pakkinti Basket with my code {code} and get {amount} in your wallet.", { code, amount: rupee(theirs) }) : t("Shop on Pakkinti Basket with my code {code}.", { code })} ${link}`;
  return (
    <Card style={{ alignItems: "center", gap: 10 }}>
      <Emoji size={50}>🎁</Emoji>
      <Txt size={17} heavy center>
        {mine && theirs ? t("You get {mine}, your friend gets {theirs}", { mine: rupee(mine), theirs: rupee(theirs) })
          : mine ? t("You get {amount} for each friend", { amount: rupee(mine) })
          : t("Your friend gets {amount}", { amount: rupee(theirs) })}
      </Txt>
      <Txt size={13} color={C.muted} center>{t("The reward goes to the wallet when your friend's first order is delivered.")}</Txt>
      <First minOrder={m.minOrder ?? 0} />
      <View style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: C.green, borderRadius: 12, backgroundColor: C.mint, paddingHorizontal: 18, paddingVertical: 10 }}>
        <Txt size={22} heavy color={C.greenDark} selectable style={{ letterSpacing: 3 }}>{code}</Txt>
      </View>
      <Btn icon="logo-whatsapp" title={t("Share on WhatsApp")} onPress={() => void Linking.openURL(whatsapp(text))} style={{ alignSelf: "stretch" }} />
    </Card>
  );
}
