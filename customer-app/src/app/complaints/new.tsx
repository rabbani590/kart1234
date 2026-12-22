import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { PhotoPicker } from "@/components/photos";
import { Btn, Card, Emoji, Field, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { COMPLAINT_TEXT_MAX, COMPLAINT_TOPICS, type Complaint } from "@/lib/website";

/** `order`: the order it is about, when opened from one. */
export default function NewComplaint() {
  const { order } = useLocalSearchParams<{ order?: string }>();
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!loggedIn) return <NeedLogin title={t("What went wrong?")} />;

  async function send() {
    if (!topic) return setError("Pick what it is about.");
    if (!text.trim()) return setError("Write what happened.");
    setBusy(true);
    setError("");
    const r = await api<{ complaint: Complaint }>("/api/me/complaints", { body: { topic, text: text.trim(), photos, ...(order ? { orderId: order } : {}) } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.replace(`/complaints/${r.data.complaint.id}`);
  }

  return (
    <Page title={t("What went wrong?")} sub={order ? `${t("About order")} #${order}` : undefined}
      footer={<>{error ? <Notice kind="error">{t(error)}</Notice> : null}<Btn title={t("Send complaint")} busy={busy} onPress={() => void send()} /></>}>
      <Card>
        <Txt bold>{t("What is it about?")}</Txt>
        {COMPLAINT_TOPICS.map((x) => {
          const on = topic === x.id;
          return (
            <Pressable key={x.id} onPress={() => setTopic(x.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.mint : C.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }}>
              <Emoji size={21}>{x.icon}</Emoji>
              <Txt bold style={{ flex: 1 }}>{t(x.label)}</Txt>
            </Pressable>
          );
        })}
      </Card>
      <Card><Field label={t("Tell us what happened")} value={text} onChangeText={setText} maxLength={COMPLAINT_TEXT_MAX} multiline numberOfLines={5} style={{ minHeight: 120 }} /></Card>
      <Card><PhotoPicker photos={photos} onChange={setPhotos} /><Txt size={12} color={C.muted}>{t("Only you and the Pakkinti Basket team can see your photos.")}</Txt></Card>
    </Page>
  );
}
