import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { ComplaintTag } from "@/components/complaint-tag";
import { PhotoPicker, SentPhotos } from "@/components/photos";
import { Btn, Card, Empty, Field, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { canWrite, COMPLAINT_TEXT_MAX, topicOf, type Complaint } from "@/lib/website";

const REFRESH_MS = 20_000;

/** One complaint: what was written, the answers, and a box to write more. */
export default function ComplaintScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [c, setC] = useState<Complaint | null>(null);
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState<"send" | "close" | null>(null);
  const [error, setError] = useState("");
  const path = `/api/me/complaints/${encodeURIComponent(id)}`;

  const load = useCallback(async () => {
    const r = await api<{ complaint: Complaint }>(path);
    if (!r.ok) return setError(r.error);
    setError("");
    setC((cur) => (cur && cur.updatedAt > r.data.complaint.updatedAt ? cur : r.data.complaint));
  }, [path]);
  useFocusEffect(useCallback(() => {
    if (!loggedIn) return;
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, loggedIn]));

  async function send(what: "send" | "close") {
    setBusy(what);
    setError("");
    const r = await api<{ complaint: Complaint }>(path, { body: what === "close" ? { close: true } : { text: text.trim(), photos } });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    setC(r.data.complaint);
    if (what === "close") return;
    setText("");
    setPhotos([]);
  }

  if (!loggedIn) return <NeedLogin title={t("Complaint")} />;
  if (!c) return <Page title={t("Complaint")}>{error ? <Empty icon="💬" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />}</Page>;
  const topic = topicOf(c.topic);
  return (
    <Page title={`${topic.icon} ${t(topic.label)}`} sub={`#${c.id}`} onRefresh={load}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <ComplaintTag status={c.status} />
        {c.orderId ? <Pressable onPress={() => router.push(`/order/${c.orderId}`)} hitSlop={8} accessibilityRole="link"><Txt bold color={C.green}>{t("Order")} #{c.orderId}</Txt></Pressable> : null}
      </View>
      {c.messages.map((m) => {
        const mine = m.from === "customer";
        return (
          <View key={m.id} style={{ maxWidth: "88%", alignSelf: mine ? "flex-end" : "flex-start", backgroundColor: mine ? C.mint2 : C.white, borderWidth: 1, borderColor: mine ? C.mint2 : C.line, borderRadius: 16, padding: 12, gap: 5 }}>
            <Txt size={12} bold color={C.greenDark}>{mine ? t("You") : t("Pakkinti Basket")}</Txt>
            <Txt size={15} style={{ lineHeight: 21 }} selectable>{m.text}</Txt>
            <SentPhotos ids={m.photos} />
            <Txt size={11} color={C.muted}>{dateTime(m.at)}</Txt>
          </View>
        );
      })}
      {c.status === "open" && <Txt size={13} color={C.muted} center>{t("We got your message. Our reply will show here and in your notifications.")}</Txt>}
      {c.status === "closed" && <Txt size={13} color={C.muted} center>{t("This complaint is closed.")}</Txt>}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {canWrite(c, Date.now()) && (
        <Card style={{ gap: 12 }}>
          <Field label={t(c.status === "closed" ? "Still not solved? Write to us again" : "Your message")} value={text} onChangeText={setText} maxLength={COMPLAINT_TEXT_MAX} multiline />
          <PhotoPicker photos={photos} onChange={setPhotos} />
          <Btn title={t("Send")} busy={busy === "send"} disabled={!text.trim() || !!busy} onPress={() => void send("send")} />
          {c.status !== "closed" && <Btn kind="plain" title={t("My problem is solved")} busy={busy === "close"} disabled={!!busy} onPress={() => void send("close")} />}
        </Card>
      )}
    </Page>
  );
}
