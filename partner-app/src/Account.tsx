// The privacy policy, and asking for the account to be deleted. Google Play requires both in the app.
import { useState } from "react";
import { Pressable } from "react-native";
import { serverBase } from "./api";
import { dateTime, openUrl } from "./format";
import { useT } from "./i18n";
import { useSession } from "./session";
import { c } from "./theme";
import { Button, Card, ErrorText, Sheet, T, useAction } from "./ui";
import { useLoad } from "./usePoll";

export function PrivacyLink() {
  const t = useT();
  return (
    <Pressable accessibilityRole="link" onPress={() => openUrl(`${serverBase() || window.location.origin}/privacy`)} hitSlop={10}>
      <T small bold center color={c.greenDark}>{t("Privacy policy")}</T>
    </Pressable>
  );
}

/** Pakkinti Basket deletes the account after the pay and the store's cash are settled, so nobody loses money. */
export function DeleteAccount({ role }: { role: "rider" | "store" }) {
  const t = useT();
  const { call } = useSession();
  const path = `/api/${role === "rider" ? "rider" : "owner"}/closing`;
  const { data, reload } = useLoad<{ requestedAt: number | null }>(path);
  const [open, setOpen] = useState(false);
  const { error, run } = useAction();
  const send = async (method: "POST" | "DELETE") => {
    if (!(await run(() => call(method, path, method === "POST" ? { confirm: true } : undefined)))) return;
    setOpen(false);
    await reload();
  };

  if (data?.requestedAt)
    return (
      <Card style={{ borderColor: c.red }}>
        <T bold>{t("You asked us to delete your account")}</T>
        <T small>{t("Asked on {date}. We settle the money with you first, then delete it within 30 days.", { date: dateTime(data.requestedAt) })}</T>
        <ErrorText text={error} />
        <Button kind="plain" label={t("Keep my account")} onPress={() => send("DELETE")} />
      </Card>
    );
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={10} style={{ paddingVertical: 6 }}>
        <T small bold center color={c.red}>{t("Delete my account")}</T>
      </Pressable>
      <Sheet title={t("Delete your account?")} open={open} onClose={() => setOpen(false)}>
        <T>{t("Your login, name, phone number, papers and bank details are deleted for good. You can't log in after that.")}</T>
        <T>{t("Records of past orders and payments stay without your personal details, because the accounts need them.")}</T>
        <T>{t("We settle the money with you first, then delete it within 30 days. You can change your mind until then.")}</T>
        <ErrorText text={error} />
        <Button kind="danger" label={t("Yes, delete my account")} onPress={() => send("POST")} />
      </Sheet>
    </>
  );
}
