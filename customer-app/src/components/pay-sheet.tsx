import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { openPayPage, usePay } from "@/lib/pay";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { Btn, Emoji, Notice, Sheet, Txt } from "./ui";

const LOOK_EVERY_MS = 4000;

/** Waits for an online payment while the customer pays in the browser. Lives above every screen. */
export function PaySheet() {
  const t = useT();
  const { payment: p, look, drop } = usePay();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = p?.id;
  const waiting = p?.status === "pending" || p?.status === "paid";

  useEffect(() => {
    if (!id || !waiting) return;
    const ask = () => void look().then((e) => setError(e ?? ""));
    ask();
    const timer = setInterval(() => AppState.currentState === "active" && ask(), LOOK_EVERY_MS);
    const sub = AppState.addEventListener("change", (s) => s === "active" && ask());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [id, waiting, look]);

  // A paid order opens by itself.
  const orderId = p?.status === "done" ? p.orderId : null;
  useEffect(() => {
    if (!orderId) return;
    drop();
    void useShop.getState().load(true); // stock went down
    router.dismissTo("/");
    router.push(`/order/${orderId}?placed=1`);
  }, [orderId, drop]);

  if (!p || orderId) return null;
  const forOrder = p.purpose === "order";
  const amount = rupee(p.amount);
  const [icon, title] = {
    pending: ["📲", t("Not paid yet: {amount}", { amount })],
    paid: ["⏳", t("Checking your payment")],
    done: ["✅", t("{amount} paid. Thank you!", { amount })],
    wallet: ["👛", t("Your order couldn't be placed")],
    failed: ["⌛", t("This payment was not completed")],
  }[p.status];
  return (
    <Sheet open title={t("Pay online")} onClose={drop}>
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 8 }} accessibilityLiveRegion="polite">
        <Emoji size={46}>{icon}</Emoji>
        <Txt size={18} heavy center>{title}</Txt>
        {p.status === "pending" && <Txt color={C.muted} center>{t("Pay in the browser page that opened, then come back here. If you have already paid, wait a moment. Don't pay twice.")}</Txt>}
        {p.status === "wallet" && (
          <>
            {p.message ? <Txt color={C.muted} center>{t(p.message)}</Txt> : null}
            <Txt bold center>{t("Your {amount} is safe in your Pakkinti Wallet. Use it for your next order.", { amount })}</Txt>
          </>
        )}
        {p.status === "failed" && <Txt color={C.muted} center>{t(forOrder ? "No order was placed. If money left your account, your bank or we will return it." : "If money left your account, your bank or we will return it.")}</Txt>}
      </View>
      {waiting && error ? <Notice kind="warn">{t(error)}</Notice> : null}
      {p.status === "pending" && <Btn title={t("Open the payment page")} onPress={() => void openPayPage(p)} />}
      {waiting ? (
        <>
          <Btn kind="soft" title={t("Check again")} busy={busy} onPress={async () => {
            setBusy(true);
            setError((await look()) ?? "");
            setBusy(false);
          }} />
          {p.status === "pending" && forOrder && <Btn kind="plain" title={t("Choose another way to pay")} onPress={drop} />}
        </>
      ) : <Btn title={t("Done")} onPress={drop} />}
    </Sheet>
  );
}
