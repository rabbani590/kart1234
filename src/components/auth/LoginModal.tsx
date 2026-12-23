"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  OTP_LENGTH, RESEND_SECONDS, askHasPassword, isValidPhone, loginOptions, passwordLogin, savePassword, sendEmailCode, sendOtp, verifyEmailCode, verifyOtp,
  type Join, type LoggedIn, type LoginOptions,
} from "@/lib/auth";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { googleCanOpen } from "@/lib/google-login";
import { syncSession } from "@/lib/session-sync";
import { useUser } from "@/lib/store/user";
import { useT } from "@/lib/i18n";

type Step = "start" | "password" | "otp" | "new";

export function LoginModal() {
  const open = useUser((s) => s.loginOpen);
  const setOpen = useUser((s) => s.setLoginOpen);
  const t = useT();

  // Load the saved user from localStorage after the first render.
  // Re-read it when another tab logs in or out.
  useEffect(() => {
    Promise.resolve(useUser.persist.rehydrate()).then(() => syncSession());
    const onStorage = (e: StorageEvent) => e.key === "kart-user" && useUser.persist.rehydrate();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  if (!open) return null;

  // Portal to <body> so the sticky header's stacking context cannot clip it.
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <div onClick={() => setOpen(false)} className="absolute inset-0 bg-[rgba(6,30,16,0.45)]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className="relative max-h-[100dvh] w-full max-w-[420px] overflow-y-auto rounded-t-2xl bg-white p-6 shadow-kart-lg sm:rounded-2xl"
      >
        <button
          type="button"
          aria-label={t("Close login")}
          onClick={() => setOpen(false)}
          className="absolute top-3 right-3 h-9 w-9 rounded-lg text-2xl hover:bg-kart-mint"
        >
          ×
        </button>
        <LoginFlow />
      </div>
    </div>,
    document.body,
  );
}

const INPUT = "h-12 w-full rounded-xl border border-kart-line bg-kart-offwhite px-3 text-base outline-none focus:border-kart-green focus:bg-white";
const MAIN = "mt-4 h-12 w-full rounded-xl bg-kart-green font-semibold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:bg-kart-line disabled:text-kart-muted";
const LINK = "font-semibold text-kart-green hover:underline disabled:opacity-60";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Phone number or email, then a password or a code. After a code, new customers are asked to create a password.
 * join: a Google login waiting for its phone number; the code then also links the two.
 * back: the page Google returns to, when it isn't this one. notice: why an earlier try failed.
 */
export function LoginFlow({ join: first, back, notice = "", onDone }: { join?: Join; back?: string; notice?: string; onDone?: () => void }) {
  const t = useT();
  const [step, setStep] = useState<Step>("start");
  const [join, setJoin] = useState(first);
  const [on, setOn] = useState<LoginOptions | null>(null); // null: not known yet
  const [byEmail, setByEmail] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [forgot, setForgot] = useState(false);
  const [passwordToken, setPasswordToken] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [otpToken, setOtpToken] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const startRef = useRef<HTMLInputElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);
  // Bumped whenever the flow changes, so late async results are ignored.
  const reqId = useRef(0);

  const who = byEmail ? email.trim().toLowerCase() : phone;
  const valid = byEmail ? EMAIL_RE.test(who) : isValidPhone(phone);

  useEffect(() => {
    const ids = reqId;
    return () => {
      ids.current++; // modal closed: drop any pending request
    };
  }, []);

  useEffect(() => {
    let gone = false;
    void loginOptions().then((o) => {
      if (gone) return;
      const google = o.google && googleCanOpen();
      setOn({ ...o, google });
      if (!google) startRef.current?.focus(); // with Google on offer, the keyboard would cover its button
    });
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  /** Runs one request; the answer is null when the customer went elsewhere meanwhile. */
  const ask = async <T,>(work: Promise<T>): Promise<T | null> => {
    const id = ++reqId.current;
    setBusy(true);
    setError("");
    const r = await work;
    if (id !== reqId.current) return null;
    setBusy(false);
    return r;
  };

  const go = (to: Step) => {
    reqId.current++;
    setBusy(false);
    setError("");
    setPassword("");
    setStep(to);
  };

  const finish = () => {
    useUser.getState().setLoginOpen(false);
    onDone?.();
  };

  /** The login worked. The box stays open only to create a password. */
  const enter = (r: LoggedIn, makePassword: boolean) => {
    useUser.setState({ user: { phone: r.user.phone, name: r.user.name ?? undefined } });
    void syncSession();
    if (!makePassword || !r.passwordToken) return finish();
    setPasswordToken(r.passwordToken);
    go("new");
  };

  const requestCode = async () => {
    const res = await ask(byEmail ? sendEmailCode(who).then((r) => (r.ok ? { ok: true as const, otpToken: r.data.emailToken, resendIn: r.data.resendIn, demoOtp: "" } : { ok: false as const, error: r.error, retryAfter: Number(r.extra?.retryAfter) || 0 })) : sendOtp(phone));
    if (!res) return;
    if (!res.ok) {
      if (res.retryAfter) setResendIn(res.retryAfter);
      return setError(res.error);
    }
    setStep("otp");
    setOtp("");
    setOtpToken(res.otpToken);
    setDemoOtp(res.demoOtp ?? "");
    setResendIn(res.resendIn || RESEND_SECONDS);
    setTimeout(() => otpRef.current?.focus(), 0);
  };

  const start = async () => {
    setForgot(false);
    if (on?.password && !join) {
      const r = await ask(askHasPassword(who));
      if (!r) return;
      if (r.ok && r.data.password) return go("password");
    }
    await requestCode();
  };

  const submitPassword = async () => {
    const r = await ask(passwordLogin(who, password));
    if (!r) return;
    if (r.ok) return enter(r.data, false);
    setPassword("");
    setError(r.error);
  };

  const submitCode = async (code: string) => {
    if (byEmail) {
      const r = await ask(verifyEmailCode(who, code, otpToken));
      if (!r) return;
      if (r.ok && r.data.needPhone) {
        setJoin(r.data);
        setByEmail(false);
        return go("start");
      }
      if (r.ok && !r.data.needPhone) return enter(r.data, forgot || !r.data.hasPassword);
      setOtp("");
      return setError(r.ok ? "" : r.error);
    }
    const r = await ask(verifyOtp(phone, code, otpToken, join?.joinToken));
    if (!r) return;
    // Someone who came with Google logs in with Google next time.
    if (r.ok) return enter(r.data, forgot || (!r.data.hasPassword && !first));
    setOtp("");
    setError(r.error);
  };

  const submitNew = async () => {
    const r = await ask(savePassword(password, passwordToken));
    if (!r) return;
    if (r.ok) return finish();
    setError(r.error);
  };

  const problem = error && <p role="alert" className="mt-2 text-sm text-red-600">{t(error)}</p>;

  if (step === "start") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !busy) void start();
        }}
      >
        <div className="mb-1 text-3xl" aria-hidden>
          🛒
        </div>
        <h2 id="login-title" className="text-xl font-bold">
          {t(join ? "Check your mobile number" : "Log in or sign up")}
        </h2>
        <p className="mt-1 text-sm text-kart-muted">
          {join ? t("We text you a code this one time. Next time, {email} is enough.", { email: join.email }) : t("Groceries delivered in 10 minutes")}
        </p>
        {!join && !on && <div className="mt-5 h-12 animate-pulse rounded-xl bg-kart-offwhite" />}
        {!join && on?.google && (
          <div className="mt-5">
            <GoogleButton back={back} />
            <p className="mt-4 -mb-2 text-center text-sm text-kart-muted">{t("or")}</p>
          </div>
        )}
        {byEmail ? (
          <input
            key="email"
            autoFocus
            type="email"
            autoComplete="username"
            value={email}
            maxLength={120}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            placeholder={t("Email address")}
            aria-label={t("Email address")}
            className={`mt-5 ${INPUT}`}
          />
        ) : (
          <label className="mt-5 flex h-12 items-center rounded-xl border border-kart-line bg-kart-offwhite focus-within:border-kart-green focus-within:bg-white">
            <span className="border-r border-kart-line px-3 font-semibold">+91</span>
            <input
              ref={startRef}
              autoFocus={!!join}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => {
                // Accept pasted "+91 98765-43210" etc: keep the last 10 digits.
                const digits = e.target.value.replace(/\D/g, "");
                setPhone((digits.length > 10 ? digits.replace(/^(91|0)/, "") : digits).slice(0, 10));
                setError("");
              }}
              placeholder={t("Enter mobile number")}
              aria-label={t("Mobile number")}
              className="h-full flex-1 bg-transparent px-3 text-base outline-none"
            />
          </label>
        )}
        {problem}
        <button type="submit" disabled={!valid || busy} className={MAIN}>
          {t(busy ? "Please wait…" : "Continue")}
        </button>
        {!join && on?.email && (
          <p className="mt-3 text-center text-sm">
            <button type="button" className={LINK} onClick={() => { setByEmail(!byEmail); setError(""); }}>
              {t(byEmail ? "Use mobile number instead" : "Use email instead")}
            </button>
          </p>
        )}
        <p className="mt-3 text-center text-xs text-kart-muted">
          {t("By continuing, you agree to our Terms of Service and Privacy Policy")}
        </p>
      </form>
    );
  }

  if (step === "new") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (password && !busy) void submitNew();
        }}
      >
        <h2 id="login-title" className="text-xl font-bold">{t("Create a password")}</h2>
        <p className="mt-1 text-sm text-kart-muted">{t("Next time you can log in with it, without a code.")}</p>
        <input type="text" name="username" autoComplete="username" value={who} readOnly hidden />
        <PasswordInput value={password} onChange={setPassword} fresh />
        <p className="mt-2 text-xs text-kart-muted">{t("At least 8 characters")}</p>
        {problem}
        <button type="submit" disabled={!password || busy} className={MAIN}>{t(busy ? "Please wait…" : "Save password")}</button>
        <p className="mt-3 text-center text-sm">
          <button type="button" className={LINK} onClick={finish}>{t("Not now")}</button>
        </p>
      </form>
    );
  }

  const changeWho = (
    <button type="button" onClick={() => go("start")} className={`mb-2 text-sm ${LINK}`}>
      ← {t(byEmail ? "Change email" : "Change number")}
    </button>
  );
  const shown = <strong className="break-all text-kart-ink">{byEmail ? who : `+91 ${phone}`}</strong>;

  if (step === "password") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (password && !busy) void submitPassword();
        }}
      >
        {changeWho}
        <h2 id="login-title" className="text-xl font-bold">{t("Enter your password")}</h2>
        <p className="mt-1 text-sm text-kart-muted">{shown}</p>
        <input type="text" name="username" autoComplete="username" value={who} readOnly hidden />
        <PasswordInput value={password} onChange={setPassword} />
        {problem}
        <button type="submit" disabled={!password || busy} className={MAIN}>{t(busy ? "Please wait…" : "Log in")}</button>
        <p className="mt-3 text-center text-sm">
          <button
            type="button"
            disabled={busy}
            className={LINK}
            onClick={() => {
              setForgot(true);
              void requestCode();
            }}
          >
            {t("Forgot password? Get a code")}
          </button>
        </p>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (otp.length === OTP_LENGTH && !busy) void submitCode(otp);
      }}
    >
      {changeWho}
      <h2 id="login-title" className="text-xl font-bold">
        {t("Enter OTP")}
      </h2>
      <p className="mt-1 text-sm text-kart-muted">
        {t("Sent to")} {shown}
      </p>
      <input
        ref={otpRef}
        type="text"
        inputMode="numeric"
        autoFocus
        autoComplete="one-time-code"
        value={otp}
        onChange={(e) => {
          const code = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
          setOtp(code);
          setError("");
          if (code.length === OTP_LENGTH && !busy) void submitCode(code);
        }}
        placeholder="• • • • • •"
        aria-label={t("One-time password")}
        className="mt-5 h-14 w-full rounded-xl border border-kart-line bg-kart-offwhite text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-kart-green focus:bg-white"
      />
      {problem}
      {demoOtp && (
        // Dummy SMS: the server sends the code back so the demo works without a real SMS provider.
        <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 text-xs text-kart-green-deep">
          {t("Demo mode: use OTP")} <strong className="tracking-widest">{demoOtp}</strong>
        </p>
      )}
      <button type="submit" disabled={otp.length !== OTP_LENGTH || busy} className={MAIN}>
        {t(busy ? "Verifying…" : "Verify & continue")}
      </button>
      <div className="mt-3 text-center text-sm">
        {resendIn > 0 ? (
          <span className="text-kart-muted">{t("Resend OTP in {n}s", { n: resendIn })}</span>
        ) : (
          <button type="button" disabled={busy} onClick={() => void requestCode()} className={LINK}>
            {t("Resend OTP")}
          </button>
        )}
      </div>
    </form>
  );
}

function PasswordInput({ value, onChange, fresh }: { value: string; onChange: (v: string) => void; fresh?: boolean }) {
  const t = useT();
  const [show, setShow] = useState(false);
  return (
    <div className="relative mt-5">
      <input
        autoFocus
        type={show ? "text" : "password"}
        name="password"
        autoComplete={fresh ? "new-password" : "current-password"}
        autoCapitalize="none"
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t("Password")}
        placeholder={t("Password")}
        className={`${INPUT} pr-20`}
      />
      <button type="button" onClick={() => setShow(!show)} className="absolute top-0 right-0 h-12 px-4 text-sm font-semibold text-kart-green">
        {t(show ? "Hide" : "Show")}
      </button>
    </div>
  );
}
