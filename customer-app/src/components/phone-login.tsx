import { useEffect, useRef, useState } from "react";
import { Image, Pressable, TextInput, View } from "react-native";
import { Btn, Field, Notice, Page, Txt } from "@/components/ui";
import { api, type ApiResult } from "@/lib/api";
import { openGoogle, type IdentityAnswer, type Join, type LoggedIn } from "@/lib/google";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

type Sent = { otpToken: string; resendIn: number; demoOtp?: string };
type Step = "start" | "password" | "code" | "new";

/**
 * The login page: phone number or email, then a password or a code. After a code, new customers are asked to create a password.
 * join: a Google login waiting for its phone number; the code then also links the two.
 * next: where to go after logging in. notice: why an earlier try failed. onGoogle: opens the address Google came back to.
 */
export function PhoneLogin({ join: first, next = "", notice = "", onDone, onGoogle }: { join?: Join; next?: string; notice?: string; onDone: () => void; onGoogle: (url: string) => void }) {
  const t = useT();
  const on = useShop((s) => s.config?.login);
  const length = on?.otpLength ?? 6;
  const login = useSession((s) => s.login);
  const [step, setStep] = useState<Step>("start");
  const [join, setJoin] = useState(first);
  const google = !!on?.google && !join;
  const [byEmail, setByEmail] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [done, setDone] = useState<LoggedIn | null>(null); // logged in, creating a password
  const [sent, setSent] = useState<Sent | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const checking = useRef(false);

  const who = byEmail ? email.trim().toLowerCase() : phone;
  const shown = byEmail ? who : `+91 ${phone}`;

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const ask = async <T,>(path: string, body: object): Promise<ApiResult<T>> => {
    setBusy(true);
    setError("");
    const r = await api<T>(path, { body });
    setBusy(false);
    return r;
  };

  function go(to: Step) {
    setError("");
    setPassword("");
    setShow(false);
    setStep(to);
  }

  async function withGoogle() {
    setBusy(true);
    setError("");
    const url = await openGoogle(next).catch(() => setError("Google login did not work. Please try again."));
    setBusy(false);
    if (url) onGoogle(url);
  }

  async function sendCode() {
    const r = byEmail ? await ask<{ emailToken: string; resendIn: number }>("/api/auth/email/send", { email: who }) : await ask<Sent>("/api/auth/send-otp", { phone });
    if (!r.ok) return setError(r.error);
    const s: Sent = "emailToken" in r.data ? { otpToken: r.data.emailToken, resendIn: r.data.resendIn } : r.data;
    setSent(s);
    setOtp("");
    setWait(s.resendIn);
    setStep("code");
  }

  async function start() {
    if (byEmail ? !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(who) : !/^[6-9]\d{9}$/.test(phone)) return setError(byEmail ? "Enter a valid email address." : "Enter a valid 10-digit mobile number");
    setForgot(false);
    if (on?.password && !join) {
      const r = await ask<{ password: boolean }>("/api/auth/methods", { login: who });
      if (r.ok && r.data.password) return go("password");
    }
    await sendCode();
  }

  async function enter(r: LoggedIn, makePassword: boolean) {
    await login(r.token, r.user);
    if (!makePassword || !r.passwordToken) return onDone();
    setDone(r);
    go("new");
  }

  async function verify(code: string) {
    if (!sent || checking.current || code.length !== length) return;
    checking.current = true;
    const r = byEmail
      ? await ask<IdentityAnswer>("/api/auth/email/verify", { email: who, otp: code, emailToken: sent.otpToken })
      : await ask<LoggedIn>("/api/auth/verify-otp", { phone, otp: code, otpToken: sent.otpToken, joinToken: join?.joinToken });
    checking.current = false;
    if (!r.ok) {
      setOtp("");
      return setError(r.error);
    }
    if ("needPhone" in r.data && r.data.needPhone) {
      setJoin(r.data);
      setByEmail(false);
      return go("start");
    }
    const data = r.data as LoggedIn;
    // Someone who came with Google logs in with Google next time.
    await enter(data, forgot || (!data.hasPassword && !first));
  }

  async function withPassword() {
    if (!password) return;
    const r = await ask<LoggedIn>("/api/auth/password", { login: who, password });
    if (r.ok) return enter(r.data, false);
    setPassword("");
    setError(r.error);
  }

  async function savePassword() {
    if (!done || !password) return;
    const r = await ask<{ token: string }>("/api/me/password", { password, passwordToken: done.passwordToken });
    if (!r.ok) return setError(r.error);
    await login(r.data.token, done.user); // the login from before may have ended
    onDone();
  }

  const link = (title: string, onPress: () => void, off = false) => (
    <Pressable disabled={off} onPress={onPress} hitSlop={8} accessibilityRole="button" style={{ paddingVertical: 6 }}><Txt bold center color={off ? C.muted : C.green}>{title}</Txt></Pressable>
  );
  const problem = error ? <Notice kind="error">{t(error)}</Notice> : null;
  const passwordField = (
    <View>
      <Field key={step} label={t("Password")} value={password} onChangeText={setPassword} secureTextEntry={!show} autoFocus autoCapitalize="none" autoCorrect={false} maxLength={100}
        autoComplete={step === "new" ? "new-password" : "current-password"} textContentType={step === "new" ? "newPassword" : "password"} onSubmitEditing={() => void (step === "new" ? savePassword() : withPassword())} />
      <Pressable onPress={() => setShow(!show)} hitSlop={8} accessibilityRole="button" style={{ position: "absolute", top: 0, right: 0 }}><Txt size={13} bold color={C.green}>{t(show ? "Hide" : "Show")}</Txt></Pressable>
    </View>
  );

  const title = step === "code" ? "Enter the code" : step === "password" ? "Enter your password" : step === "new" ? "Create a password" : join ? "Check your mobile number" : "Groceries in minutes";
  const text = step === "code" ? t("We sent a {n}-digit code to {to}", { n: length, to: shown })
    : step === "password" ? shown
    : step === "new" ? t("Next time you can log in with it, without a code.")
    : join ? t("We text you a code this one time. Next time, {email} is enough.", { email: join.email })
    : t(google || on?.email ? "Log in or sign up" : "Log in or sign up with your mobile number");

  return (
    <Page title={t("Log in")} bg={C.white}>
      <View style={{ alignItems: "center", paddingVertical: 14, gap: 10 }}>
        <Image source={require("../../assets/icon.png")} style={{ width: 72, height: 72, borderRadius: 20 }} accessible={false} />
        <Txt size={22} heavy center>{t(title)}</Txt>
        <Txt color={C.muted} center>{text}</Txt>
      </View>
      {step === "start" && (
        <>
          {google && (
            <>
              <Btn kind="plain" icon="logo-google" title={t("Continue with Google")} disabled={busy} onPress={() => void withGoogle()} />
              <Txt center color={C.muted}>{t("or")}</Txt>
            </>
          )}
          {byEmail ? (
            <Field label={t("Email address")} value={email} onChangeText={setEmail} autoFocus keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={120} onSubmitEditing={() => void start()} />
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: C.green, borderRadius: 14, paddingHorizontal: 14, gap: 10 }}>
              <Txt size={18} bold>+91</Txt>
              <TextInput value={phone} onChangeText={(v) => setPhone(v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(0, 10))} keyboardType="number-pad" autoFocus={!google} autoComplete="tel-national" textContentType="telephoneNumber"
                placeholder={t("Mobile number")} placeholderTextColor="#94A69B" accessibilityLabel={t("Mobile number")} onSubmitEditing={() => void start()}
                style={[{ flex: 1, fontSize: 19, height: 56, color: C.ink, letterSpacing: 1 }, { outlineStyle: "none" } as object]} />
            </View>
          )}
          {problem}
          <Btn title={t("Continue")} busy={busy} disabled={byEmail ? !who : phone.length !== 10} onPress={() => void start()} />
          {on?.email && !join ? link(t(byEmail ? "Use mobile number instead" : "Use email instead"), () => { setByEmail(!byEmail); setError(""); }) : null}
        </>
      )}
      {step === "password" && (
        <>
          {passwordField}
          {problem}
          <Btn title={t("Log in")} busy={busy} disabled={!password} onPress={() => void withPassword()} />
          {link(t("Forgot password? Get a code"), () => { setForgot(true); void sendCode(); }, busy)}
          {link(t(byEmail ? "Change email" : "Change number"), () => go("start"), busy)}
        </>
      )}
      {step === "new" && (
        <>
          {passwordField}
          <Txt size={13} color={C.muted}>{t("At least 8 characters")}</Txt>
          {problem}
          <Btn title={t("Save password")} busy={busy} disabled={!password} onPress={() => void savePassword()} />
          {link(t("Not now"), onDone, busy)}
        </>
      )}
      {step === "code" && sent && (
        <>
          <TextInput value={otp} autoFocus keyboardType="number-pad" maxLength={length} autoComplete="sms-otp" textContentType="oneTimeCode" accessibilityLabel={t("Enter the code")}
            onChangeText={(v) => {
              const code = v.replace(/\D/g, "").slice(0, length);
              setOtp(code);
              void verify(code);
            }}
            style={{ borderWidth: 1.5, borderColor: error ? C.red : C.green, borderRadius: 14, height: 62, fontSize: 28, fontWeight: "800", letterSpacing: 12, textAlign: "center", color: C.ink }} />
          {sent.demoOtp ? <Notice>{t("Test mode: your code is {code}", { code: sent.demoOtp })}</Notice> : null}
          {problem}
          <Btn title={t("Verify and continue")} busy={busy} disabled={otp.length !== length} onPress={() => void verify(otp)} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {link(t(byEmail ? "Change email" : "Change number"), () => go("start"), busy)}
            {link(wait > 0 ? t("Resend in {n} s", { n: wait }) : t("Resend code"), () => void sendCode(), wait > 0 || busy)}
          </View>
        </>
      )}
    </Page>
  );
}
