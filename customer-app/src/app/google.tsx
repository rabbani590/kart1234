// Where Google sends the customer back to. The first time, it asks for the phone number too.
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator } from "react-native";
import { PhoneLogin } from "@/components/phone-login";
import { Page, Txt } from "@/components/ui";
import { finishGoogle, takeSaved, type Join } from "@/lib/google";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { openReturn } from "./login";

const EXPIRED = "This Google login has expired. Please try again.";
const WHY: Record<string, string> = { cancelled: "You closed the Google login. Try again, or use your mobile number.", failed: "Google login did not work. Please try again." };

/** The login page is still open below this one: leave both. */
function leave(next: string) {
  if (!router.canDismiss()) return router.replace((next || "/") as Href);
  router.dismissAll();
  if (next) router.push(next as Href);
}

export default function GoogleReturn() {
  const t = useT();
  const { code, state, error: why } = useLocalSearchParams<{ code?: string; state?: string; error?: string }>();
  const [next, setNext] = useState("");
  const [join, setJoin] = useState<Join>();
  const [error, setError] = useState("");
  const done = useRef("");

  useEffect(() => {
    const key = code ?? why ?? "none";
    if (done.current === key) return; // Google's code works once
    done.current = key;
    const run = async () => {
      const saved = await takeSaved();
      setNext(saved?.next ?? "");
      if (why) return setError(WHY[why] ?? EXPIRED);
      if (!code || !state || !saved) return setError(EXPIRED);
      const r = await finishGoogle(code, state, saved.verifier);
      if (!r.ok) return setError(r.error);
      if (r.data.needPhone) return setJoin(r.data);
      await useSession.getState().login(r.data.token, r.data.user);
      leave(saved.next);
    };
    void run();
  }, [code, state, why]);

  if (join || error) return <PhoneLogin key={join ? "join" : error} join={join} next={next} notice={error} onDone={() => leave(next)} onGoogle={openReturn} />;
  return (
    <Page title={t("Log in")} bg={C.white}>
      <ActivityIndicator color={C.green} size="large" style={{ marginTop: 60 }} />
      <Txt center color={C.muted}>{t("Logging you in…")}</Txt>
    </Page>
  );
}
