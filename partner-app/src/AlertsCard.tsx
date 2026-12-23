// Keeps this phone signed up for alerts while someone is logged in, and says so when alerts are off.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { alertState, askForAlerts, phoneAddress, type AlertState } from "./alerts";
import { useLang, useT } from "./i18n";
import { useSession } from "./session";
import { Button, Note } from "./ui";

export function AlertsCard({ role }: { role: "rider" | "store" }) {
  const t = useT();
  const { lang } = useLang();
  const { call } = useSession();
  const [state, setState] = useState<AlertState>("none");
  const asked = useRef(false);
  const sent = useRef("");

  const check = useCallback(async () => {
    let now = await alertState();
    if (now === "ask" && !asked.current) {
      asked.current = true; // by itself only once; after that with the button
      now = await askForAlerts();
    }
    setState(now);
    const token = now === "on" ? await phoneAddress() : null;
    if (!token || sent.current === token + lang) return;
    await call("POST", role === "rider" ? "/api/rider/devices" : "/api/owner/devices", { token, platform: "android", lang });
    sent.current = token + lang;
  }, [call, lang, role]);

  // Again whenever the app comes back: alerts may have been allowed in the phone's settings, or there was no internet.
  useEffect(() => {
    void check().catch(() => {});
    const sub = AppState.addEventListener("change", (s) => s === "active" && void check().catch(() => {}));
    return () => sub.remove();
  }, [check]);

  if (state !== "ask" && state !== "blocked") return null;
  return (
    <>
      <Note tone="warn">{t("Alerts are off. You will miss new orders when this app is closed.")}</Note>
      <Button kind="plain" label={t("Turn on alerts")} onPress={() => askForAlerts().then(check)} />
    </>
  );
}
