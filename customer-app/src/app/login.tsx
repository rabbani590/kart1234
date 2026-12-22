import { router, useLocalSearchParams, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Btn, goBack, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { User } from "@/lib/types";

type Sent = { otpToken: string; resendIn: number; demoOtp?: string };

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const t = useT();
  const length = useShop((s) => s.config?.login.otpLength) ?? 6;
  const login = useSession((s) => s.login);
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const checking = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send() {
    if (!/^[6-9]\d{9}$/.test(phone)) return setError("Enter a valid 10-digit mobile number");
    setBusy(true);
    setError("");
    const r = await api<Sent>("/api/auth/send-otp", { body: { phone } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSent(r.data);
    setOtp("");
    setWait(r.data.resendIn);
  }

  async function verify(code: string) {
    if (!sent || checking.current || code.length !== length) return;
    checking.current = true;
    setBusy(true);
    setError("");
    const r = await api<{ user: User; token: string }>("/api/auth/verify-otp", { body: { phone, otp: code, otpToken: sent.otpToken } });
    if (r.ok) {
      await login(r.data.token, r.data.user);
      if (next) router.replace(next as Href);
      else goBack();
      return;
    }
    checking.current = false;
    setBusy(false);
    setOtp("");
    setError(r.error);
  }

  return (
    <Page title={t("Log in")} bg={C.white}>
      <View style={{ alignItems: "center", paddingVertical: 14, gap: 10 }}>
        <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: C.green, alignItems: "center", justifyContent: "center" }}><Txt size={42} heavy color={C.white}>k</Txt></View>
        <Txt size={22} heavy center>{t(sent ? "Enter the code" : "Groceries in minutes")}</Txt>
        <Txt color={C.muted} center>{sent ? t("We sent a {n}-digit code to +91 {phone}", { n: length, phone }) : t("Log in or sign up with your mobile number")}</Txt>
      </View>
      {!sent ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: C.green, borderRadius: 14, paddingHorizontal: 14, gap: 10 }}>
            <Txt size={18} bold>+91</Txt>
            <TextInput value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(0, 10))} keyboardType="number-pad" autoFocus autoComplete="tel-national" textContentType="telephoneNumber"
              placeholder={t("Mobile number")} placeholderTextColor="#94A69B" accessibilityLabel={t("Mobile number")} onSubmitEditing={() => void send()}
              style={[{ flex: 1, fontSize: 19, height: 56, color: C.ink, letterSpacing: 1 }, { outlineStyle: "none" } as object]} />
          </View>
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
          <Btn title={t("Continue")} busy={busy} disabled={phone.length !== 10} onPress={() => void send()} />
        </>
      ) : (
        <>
          <TextInput value={otp} autoFocus keyboardType="number-pad" maxLength={length} autoComplete="sms-otp" textContentType="oneTimeCode" accessibilityLabel={t("Enter the code")}
            onChangeText={(v) => {
              const code = v.replace(/\D/g, "").slice(0, length);
              setOtp(code);
              void verify(code);
            }}
            style={{ borderWidth: 1.5, borderColor: error ? C.red : C.green, borderRadius: 14, height: 62, fontSize: 28, fontWeight: "800", letterSpacing: 12, textAlign: "center", color: C.ink }} />
          {sent.demoOtp ? <Notice>{t("Test mode: your code is {code}", { code: sent.demoOtp })}</Notice> : null}
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
          <Btn title={t("Verify and continue")} busy={busy} disabled={otp.length !== length} onPress={() => void verify(otp)} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}>
            <Pressable onPress={() => { setSent(null); setError(""); }} hitSlop={8} accessibilityRole="button"><Txt bold color={C.green}>{t("Change number")}</Txt></Pressable>
            <Pressable disabled={wait > 0 || busy} onPress={() => void send()} hitSlop={8} accessibilityRole="button">
              <Txt bold color={wait > 0 ? C.muted : C.green}>{wait > 0 ? t("Resend in {n} s", { n: wait }) : t("Resend code")}</Txt>
            </Pressable>
          </View>
        </>
      )}
    </Page>
  );
}
