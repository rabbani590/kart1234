// Start a registration (phone number, login code, password), or open one that was started before.
import { useState } from "react";
import { View } from "react-native";
import { request } from "../api";
import { useT } from "../i18n";
import { useSession } from "../session";
import { Button, Chips, ErrorText, Field, Note, Page, T, useAction } from "../ui";
import { LangButton } from "./parts";

type Sent = { otpToken: string; demoOtp?: string };
const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);
type Role = "store" | "rider";

export function Register({ role: first, open }: { role: Role; open?: boolean }) {
  const t = useT();
  const { openApplication, startApplication } = useSession();
  const [role, setRole] = useState<Role>(first);
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const { error, setError, run } = useAction();
  const rider = role === "rider";
  const enough = rider ? password.length === 6 : password.length >= 6;

  const send = () =>
    run(async () => {
      setOtp("");
      setSent(await request<Sent>("POST", "/api/auth/send-otp", { phone }));
    });
  const secret = (
    <Field
      key={role}
      label={t(open ? "The password or PIN you chose" : rider ? "Choose a PIN (6 digits)" : "Choose a password (6 letters or more)")}
      secureTextEntry
      autoCapitalize="none"
      autoComplete={open ? "current-password" : "new-password"}
      inputMode={rider && !open ? "numeric" : "text"}
      value={password}
      onChangeText={(v) => setPassword(rider && !open ? digits(v, 6) : v)}
    />
  );

  return (
    <Page title={t(open ? "Open my registration" : "Register")} back right={<LangButton />}>
      {!open && (
        <>
          <T bold>{t("What do you want to register?")}</T>
          <Chips<Role>
            value={role}
            onChange={(r) => {
              setRole(r);
              setPassword("");
              setError("");
            }}
            options={[{ key: "rider", label: `🛵 ${t("Delivery rider")}` }, { key: "store", label: `🏪 ${t("Shop or restaurant")}` }]}
          />
        </>
      )}
      <Field
        label={t("Phone number")}
        placeholder="98765 43210"
        inputMode="tel"
        autoComplete="tel"
        value={phone}
        onChangeText={(v) => {
          setPhone(digits(v, 10));
          setSent(null);
        }}
      />
      {open ? (
        <>
          {secret}
          <ErrorText text={error} />
          <Button big label={t("Open")} disabled={phone.length !== 10 || password.length < 6} onPress={() => run(() => openApplication(phone, password))} />
          <T small muted center>{t("After you are approved, use the normal login instead.")}</T>
        </>
      ) : !sent ? (
        <>
          <ErrorText text={error} />
          <Button big label={t("Get the code")} disabled={phone.length !== 10} onPress={send} />
        </>
      ) : (
        <>
          {sent.demoOtp ? <Note tone="warn">{t("SMS is not switched on yet. Your code is {code}.", { code: sent.demoOtp })}</Note> : <Note>{t("We sent a code by SMS to {phone}.", { phone })}</Note>}
          <Field label={t("6-digit code")} inputMode="numeric" autoComplete="one-time-code" value={otp} onChangeText={(v) => setOtp(digits(v, 6))} />
          {secret}
          <T small muted>{t("You log in with this after you are approved. Don't forget it.")}</T>
          <ErrorText text={error} />
          <Button big label={t("Continue")} disabled={otp.length !== 6 || !enough} onPress={() => run(() => startApplication({ role, phone, otp, otpToken: sent.otpToken, password }))} />
          <View style={{ alignSelf: "center" }}><Button kind="plain" label={t("Send a new code")} onPress={send} /></View>
        </>
      )}
    </Page>
  );
}
