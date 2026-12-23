import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { NeedLogin } from "@/components/account";
import { AlertsCard } from "@/components/alerts";
import { Card, Emoji, Empty, Loading, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { Notification } from "@/lib/types";

export default function Notifications() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const loggedIn = useSession((s) => s.loggedIn);
  const [list, setList] = useState<Notification[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await api<{ notifications: Notification[]; unread: number }>(`/api/me/notifications?limit=50&lang=${lang}`);
    if (!r.ok) return setError(r.error);
    setError("");
    setList(r.data.notifications); // still shown as new this time
    if (r.data.unread) {
      const read = await api("/api/me/notifications/read", { body: { all: true } });
      if (read.ok) useSession.setState({ unread: 0 });
    }
  }, [lang]);
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("Notifications")} />;
  return (
    <Page title={t("Notifications")} onRefresh={load}>
      <AlertsCard offers />
      {!list && (error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />)}
      {list?.length === 0 && <Empty icon="🔔" title={t("Nothing here yet")} text={t("Order updates and offers will show here.")} />}
      {list?.map((n) => (
        <Card key={n.id} onPress={n.kind === "reminder" ? () => router.push("/running-low") : n.kind === "wallet" ? () => router.push("/wallet") : n.complaintId ? () => router.push(`/complaints/${n.complaintId}`) : n.orderId ? () => router.push(`/order/${n.orderId}`) : undefined} style={[{ flexDirection: "row", gap: 12 }, !n.read && { borderColor: C.green, backgroundColor: "#F7FCF9" }]}>
          <Emoji size={26}>{n.kind === "offer" ? "🎁" : n.kind === "help" ? "💬" : n.kind === "reminder" ? "🧺" : n.kind === "wallet" ? "👛" : "🛍️"}</Emoji>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold>{n.title}</Txt>
            <Txt size={13} color={C.muted}>{n.body}</Txt>
            <Txt size={11} color={C.muted}>{dateTime(n.at)}</Txt>
          </View>
        </Card>
      ))}
    </Page>
  );
}
