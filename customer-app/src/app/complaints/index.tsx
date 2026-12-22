import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { NeedLogin } from "@/components/account";
import { ComplaintTag } from "@/components/complaint-tag";
import { Btn, Card, Emoji, Empty, Loading, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { topicOf, type Complaint } from "@/lib/website";

export default function Complaints() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [list, setList] = useState<Complaint[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await api<{ complaints: Complaint[] }>("/api/me/complaints");
    if (!r.ok) return setError(r.error);
    setError("");
    setList(r.data.complaints);
  }, []);
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("Complaints")} />;
  const write = () => router.push("/complaints/new");
  return (
    <Page title={t("Complaints")} onRefresh={load} footer={list?.length ? <Btn icon="create-outline" title={t("New complaint")} onPress={write} /> : undefined}>
      {!list && (error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />)}
      {list?.length === 0 && <Empty icon="💬" title={t("No complaints")} text={t("If something went wrong, write to us and add photos. We answer here.")} action={t("Write a complaint")} onAction={write} />}
      {list?.map((c) => {
        const topic = topicOf(c.topic);
        return (
          <Card key={c.id} onPress={() => router.push(`/complaints/${c.id}`)} style={[{ flexDirection: "row", gap: 12 }, c.unread && { borderColor: C.green, backgroundColor: "#F7FCF9" }]}>
            <Emoji size={26}>{topic.icon}</Emoji>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt bold size={15}>{t(topic.label)}</Txt>
              <ComplaintTag status={c.status} />
              <Txt size={13} bold={c.unread} color={c.unread ? C.ink : C.muted} numberOfLines={2}>{c.messages.at(-1)?.text}</Txt>
              <Txt size={11} color={C.muted}>#{c.id} · {dateTime(c.updatedAt)}</Txt>
            </View>
          </Card>
        );
      })}
    </Page>
  );
}
