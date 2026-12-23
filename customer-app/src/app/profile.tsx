import { router } from "expo-router";
import { useState } from "react";
import { NeedLogin } from "@/components/account";
import { Btn, Card, Field, goBack, Notice, Page, Sheet, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { User } from "@/lib/types";

export default function Profile() {
  const t = useT();
  const { loggedIn, user, refresh, logout } = useSession();
  // The saved details can arrive after the page opens, so they show until something is typed.
  const [typedName, setName] = useState<string>();
  const name = typedName ?? user?.name ?? "";
  const [typedEmail, setEmail] = useState<string>();
  const email = typedEmail ?? user?.email ?? "";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [wallet, setWallet] = useState(false); // the server says money would be lost
  const [deleteError, setDeleteError] = useState("");
  if (!loggedIn) return <NeedLogin title={t("Your details")} />;

  async function save() {
    setBusy(true);
    setError("");
    const r = await api<{ user: User }>("/api/me", { method: "PATCH", body: { name: name.trim(), email: email.trim() } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    await refresh();
    goBack();
  }

  async function remove() {
    setBusy(true);
    setDeleteError("");
    const r = await api(`/api/me?confirm=true${wallet ? "&forfeitWallet=true" : ""}`, { method: "DELETE" });
    setBusy(false);
    if (r.ok) {
      setSure(false);
      await logout();
      return router.dismissTo("/");
    }
    if (r.code === "wallet_balance") setWallet(true);
    else setDeleteError(r.error);
  }

  return (
    <Page title={t("Your details")} footer={<Btn title={t("Save changes")} busy={busy && !sure} onPress={() => void save()} />}>
      <Card style={{ gap: 14 }}>
        <Field label={t("Name")} value={name} onChangeText={setName} maxLength={60} autoComplete="name" />
        <Field label={t("Email (optional)")} value={email} onChangeText={setEmail} maxLength={120} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Txt size={13} color={C.muted}>{t("Mobile number")}: +91 {user?.phone}</Txt>
        {error ? <Notice kind="error">{t(error)}</Notice> : null}
      </Card>
      <Btn kind="danger" title={t("Delete my account")} onPress={() => setSure(true)} />
      <Sheet open={sure} title={t("Delete your account?")} onClose={() => { setSure(false); setWallet(false); setDeleteError(""); }}>
        <Txt>{t("Your name, addresses, wallet and lists are erased. This can't be undone.")}</Txt>
        {wallet && <Notice kind="warn">{t("You will lose the {amount} in your Pakkinti wallet.", { amount: rupee(user?.wallet ?? 0) })}</Notice>}
        {deleteError ? <Notice kind="error">{t(deleteError)}</Notice> : null}
        <Btn kind="danger" title={t(wallet ? "Delete and lose the money" : "Delete my account")} busy={busy} onPress={() => void remove()} />
        <Btn kind="plain" title={t("Keep my account")} onPress={() => { setSure(false); setWallet(false); setDeleteError(""); }} />
      </Sheet>
    </Page>
  );
}
