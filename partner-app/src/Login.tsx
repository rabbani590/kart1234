import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrivacyLink } from "./Account";
import { useLang, useT } from "./i18n";
import { useNav } from "./nav";
import { Register } from "./apply/Register";
import { useSession } from "./session";
import { c } from "./theme";
import { Button, ErrorText, Field, Note, Page, T, useAction } from "./ui";

type Role = "rider" | "store";
const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);

export function Login() {
  const { loginRider, loginStore, notice } = useSession();
  const { lang, setLang } = useLang();
  const t = useT();
  const inset = useSafeAreaInsets();
  const [role, setRole] = useState<Role>("rider");
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const { error, setError, run } = useAction();
  const nav = useNav();
  const rider = role === "rider";

  const pick = (r: Role) => {
    setRole(r);
    setId("");
    setSecret("");
    setError("");
  };
  const submit = () => run(() => (rider ? loginRider(id.trim(), secret) : loginStore(id, secret)));

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.green }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}>
        <View style={{ padding: 24, paddingTop: inset.top + 24, alignItems: "center", flexGrow: 1, justifyContent: "center" }}>
          <Text style={{ color: c.white, fontSize: 36, fontWeight: "900", letterSpacing: -1, textAlign: "center" }}>
            {t("Pakkinti Basket")}<Text style={{ color: c.lime }}>.</Text>
          </Text>
          <Text style={{ color: c.white, fontSize: 16, fontWeight: "600" }}>{t("Partner app for riders and stores")}</Text>
        </View>
        <View style={{ backgroundColor: c.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: inset.bottom + 24, gap: 14, width: "100%", maxWidth: 520, alignSelf: "center" }}>
          <T bold size={18}>{t("Log in as")}</T>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <RoleTile on={rider} icon="🛵" label={t("Rider")} onPress={() => pick("rider")} />
            <RoleTile on={!rider} icon="🏪" label={t("Store")} onPress={() => pick("store")} />
          </View>
          {rider ? (
            <>
              <Field key="rid" label={t("Rider ID or phone number")} placeholder="RD04" autoCapitalize="characters" autoCorrect={false} autoComplete="username" value={id} onChangeText={setId} />
              <Field key="pin" label={t("PIN")} placeholder="••••" inputMode="numeric" secureTextEntry value={secret} onChangeText={(v) => setSecret(digits(v, 6))} onSubmitEditing={submit} />
            </>
          ) : (
            <>
              <Field key="phone" label={t("Phone number")} placeholder="98765 43210" inputMode="tel" autoComplete="tel" value={id} onChangeText={setId} />
              <Field key="password" label={t("Password")} placeholder="••••••••" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={secret} onChangeText={setSecret} onSubmitEditing={submit} />
            </>
          )}
          <ErrorText text={error || notice} />
          <Button big label={t("Log in")} disabled={!id.trim() || !secret} onPress={submit} />
          <View style={{ backgroundColor: c.mint, borderRadius: 16, padding: 14, gap: 10 }}>
            <T bold center>{t(rider ? "Want to deliver with us?" : "Want to sell with us?")}</T>
            <Button kind="plain" label={t(rider ? "Register as a rider" : "Register your shop")} onPress={() => nav.open(<Register role={role} />)} />
            <Pressable accessibilityRole="button" onPress={() => nav.open(<Register role={role} open />)} hitSlop={8}>
              <T small bold center color={c.greenDark}>{t("Already registered? See your registration")}</T>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => setLang(lang === "te" ? "en" : "te")} hitSlop={10}>
            <T bold center color={c.greenDark}>{lang === "te" ? "English" : "తెలుగు"}</T>
          </Pressable>
          <PrivacyLink />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RoleTile({ on, icon, label, onPress }: { on: boolean; icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 18, borderWidth: 2, borderColor: on ? c.green : c.line, backgroundColor: on ? c.mint : c.white }}
    >
      <Text style={{ fontSize: 34 }}>{icon}</Text>
      <T bold color={on ? c.greenDark : c.ink}>{label}</T>
    </Pressable>
  );
}

/** Store password. `first`: the admin's temporary password has to be replaced before anything else. */
export function ChangePassword({ first }: { first?: boolean }) {
  const { changePassword, logout } = useSession();
  const nav = useNav();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { error, run } = useAction();
  return (
    <Page title={first ? "Choose your password" : "Change password"} back={!first}>
      {first && <Note>The admin gave you a temporary password. Choose your own to continue.</Note>}
      <Field label={first ? "Temporary password" : "Current password"} secureTextEntry autoCapitalize="none" value={current} onChangeText={setCurrent} />
      <Field label="New password (6 letters or more)" secureTextEntry autoCapitalize="none" autoComplete="new-password" value={next} onChangeText={setNext} />
      <ErrorText text={error} />
      <Button
        big
        label="Save password"
        disabled={!current || next.length < 6}
        onPress={async () => {
          if ((await run(() => changePassword(current, next))) && !first) nav.back();
        }}
      />
      {first && <Button kind="plain" label="Log out" onPress={logout} />}
    </Page>
  );
}

