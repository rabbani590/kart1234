import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Switch, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { LowItems } from "@/components/running-low";
import { Btn, Card, Emoji, Loading, Notice, Page, Txt } from "@/components/ui";
import { signUpForAlerts } from "@/lib/alert-signup";
import { askForAlerts } from "@/lib/alerts";
import { useT } from "@/lib/i18n";
import { useRunningLow } from "@/lib/running-low";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

const DAY = 86_400_000;

function Choice({ title, text, on, onChange }: { title: string; text: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}><Txt bold>{title}</Txt><Txt size={13} color={C.muted}>{text}</Txt></View>
      <Switch accessibilityLabel={title} value={on} trackColor={{ true: C.green, false: "#B9C7BF" }} thumbColor={C.white} onValueChange={onChange} />
    </View>
  );
}

/** What is about to finish, what comes next, and the switches. */
export default function RunningLow() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const { data, error, load } = useRunningLow();
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    if (loggedIn) void load();
  }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("Running low?")} />;

  const known = data?.on ? [...data.items, ...data.next] : [];
  return (
    <Page title={t("Running low?")} onRefresh={() => load()}>
      <Txt color={C.muted}>{t("We learn from your past orders and tell you before things finish at home.")}</Txt>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {!data && !error && <Loading />}
      {data?.on && data.items.length > 0 && <LowItems key={data.items.map((i) => i.key).join()} items={data.items} title={t("May finish soon")} />}
      {data?.on && !data.items.length && (
        <Card><Txt color={C.muted} center>{t(data.learning ? "We are still learning what you buy. After you buy something on three different days, we can tell you when it may finish." : "Nothing is running low now.")}</Txt></Card>
      )}
      {known.length > 0 && (
        <Card style={{ gap: 14 }}>
          <Txt size={16} heavy>{t("Things you buy regularly")}</Txt>
          {known.map((i) => {
            const days = Math.round((i.dueAt - now) / DAY);
            return (
              <View key={i.key} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Emoji size={26}>{i.icon ?? "🛒"}</Emoji>
                <View style={{ flex: 1 }}>
                  <Txt bold>{t(i.name)}</Txt>
                  <Txt size={12} color={C.muted}>{days === 1 ? t("May finish by tomorrow") : days > 0 ? t("May finish in about {n} days", { n: days }) : t("May be finished by now")}</Txt>
                </View>
                <Btn small kind="plain" title={t("Don't ask about this")} onPress={() => void load({ never: i.key })} />
              </View>
            );
          })}
        </Card>
      )}
      {!!data?.never.length && (
        <Card style={{ gap: 12 }}>
          <Txt size={16} heavy>{t("We don't ask about these")}</Txt>
          {data.never.map((i) => (
            <View key={i.key} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Txt bold style={{ flex: 1 }}>{t(i.name)}</Txt>
              <Btn small kind="plain" title={t("Ask again")} onPress={() => void load({ again: i.key })} />
            </View>
          ))}
        </Card>
      )}
      {data && (
        <Card style={{ gap: 16 }}>
          <Choice title={t("Running low reminders")} text={t("Shown on the home page. Only you see them.")} on={data.on} onChange={(on) => void load({ on })} />
          {data.on && <Choice title={t("Send me a message too")} text={t("In your notifications and on your phone, at most once in three days.")} on={data.alerts} onChange={async (alerts) => {
            await load({ alerts });
            if (alerts && (await askForAlerts()) === "on") await signUpForAlerts();
          }} />}
        </Card>
      )}
    </Page>
  );
}
