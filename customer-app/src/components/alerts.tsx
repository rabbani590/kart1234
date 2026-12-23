// Turning on alerts, and the choice about offers.
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Switch, View } from "react-native";
import { alertState, askForAlerts, useAlerts, type AlertState } from "@/lib/alerts";
import { setOffers, signUpForAlerts, wantsOffers } from "@/lib/alert-signup";
import { useLang, useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { Btn, Card, Txt } from "./ui";

/** Keeps the server up to date about this phone, and opens the right page when an alert is tapped. */
export function AlertsRunner() {
  const loggedIn = useSession((s) => s.loggedIn);
  const lang = useLang((s) => s.lang);
  useEffect(() => {
    if (loggedIn) void signUpForAlerts();
  }, [loggedIn, lang]);
  useAlerts(
    (d) => router.push(d.complaintId ? `/complaints/${d.complaintId}` : d.orderId ? `/order/${d.orderId}` : d.kind === "reminder" ? "/running-low" : "/notifications"),
    () => void useSession.getState().refreshUnread(),
  );
  return null;
}

/** Shown while alerts are off. `ask`: the phone's question comes up by itself (right after an order). */
export function AlertsCard({ ask, offers }: { ask?: boolean; offers?: boolean }) {
  const t = useT();
  const [state, setState] = useState<AlertState>("none");
  const [wants, setWants] = useState(false);
  const asked = useRef(false);

  const turnOn = useCallback(async () => {
    const now = await askForAlerts();
    setState(now);
    if (now === "on") await signUpForAlerts();
  }, []);
  useEffect(() => {
    const look = async () => {
      setWants(await wantsOffers());
      const now = await alertState();
      setState(now);
      if (now === "ask" && ask && !asked.current) {
        asked.current = true;
        await turnOn();
      } else if (now === "on") await signUpForAlerts(); // perhaps allowed in the phone's settings just now
    };
    void look();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void look());
    return () => sub.remove();
  }, [ask, turnOn]);

  if (state === "ask" || state === "blocked")
    return (
      <Card style={{ gap: 10 }}>
        <Txt bold>🔔 {t("Know when your order is on the way")}</Txt>
        <Txt size={13} color={C.muted}>{t("Turn on alerts to hear about your order even when the app is closed.")}</Txt>
        <Btn small title={t("Turn on alerts")} onPress={() => void turnOn()} />
      </Card>
    );
  if (state !== "on" || !offers) return null;
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt bold>{t("Alerts about offers")}</Txt>
        <Txt size={13} color={C.muted}>{t("Order alerts always come. Offers only if you want them.")}</Txt>
      </View>
      <Switch accessibilityLabel={t("Alerts about offers")} value={wants} trackColor={{ true: C.green, false: "#B9C7BF" }} thumbColor={C.white}
        onValueChange={(yes) => { setWants(yes); void setOffers(yes); }} />
    </Card>
  );
}
