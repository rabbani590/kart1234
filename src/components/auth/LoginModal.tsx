"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { OTP_LENGTH, RESEND_SECONDS, isValidPhone, sendOtp, verifyOtp } from "@/lib/auth";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { googleCanOpen, loginOptions, type Join } from "@/lib/google-login";
import { syncSession } from "@/lib/session-sync";
import { useUser } from "@/lib/store/user";
import { useT } from "@/lib/i18n";

type Step = "phone" | "otp";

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

/**
 * join: a Google login waiting for its phone number; the code then also links the two.
 * back: the page Google returns to, when it isn't this one. notice: why an earlier try failed.
 */
export function LoginFlow({ join, back, notice = "", onDone }: { join?: Join; back?: string; notice?: string; onDone?: () => void }) {
  const login = useUser((s) => s.login);
  const t = useT();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [otpToken, setOtpToken] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [google, setGoogle] = useState<boolean | null>(join ? false : null); // null: not known yet
  const phoneRef = useRef<HTMLInputElement>(null);
  const otpRef = useRef<HTMLInputElement>(null);
  // Bumped whenever the flow changes, so late async results are ignored.
  const reqId = useRef(0);

  useEffect(() => {
    const ids = reqId;
    return () => {
      ids.current++; // modal closed: drop any pending request
    };
  }, []);

  useEffect(() => {
    if (join) return;
    let gone = false;
    void loginOptions().then((o) => {
      if (gone) return;
      const show = o.google && googleCanOpen();
      setGoogle(show);
      if (!show) phoneRef.current?.focus(); // with Google on offer, the keyboard would cover its button
    });
    return () => {
      gone = true;
    };
  }, [join]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const requestOtp = async () => {
    const id = ++reqId.current;
    setBusy(true);
    setError("");
    const res = await sendOtp(phone);
    if (id !== reqId.current) return;
    setBusy(false);
    if (!res.ok) {
      if (res.retryAfter) setResendIn(res.retryAfter);
      return setError(res.error ?? "Could not send OTP");
    }
    setStep("otp");
    setOtp("");
    setOtpToken(res.otpToken);
    setDemoOtp(res.demoOtp ?? "");
    setResendIn(res.resendIn || RESEND_SECONDS);
    setTimeout(() => otpRef.current?.focus(), 0);
  };

  const submitOtp = async (code: string) => {
    const id = ++reqId.current;
    setBusy(true);
    setError("");
    const res = await verifyOtp(phone, code, otpToken, join?.joinToken);
    if (id !== reqId.current) return;
    setBusy(false);
    if (!res.ok) {
      setOtp("");
      return setError(res.error ?? "Could not verify OTP");
    }
    login({ phone, name: res.user.name ?? undefined });
    syncSession();
    onDone?.();
  };

  if (step === "phone") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isValidPhone(phone) && !busy) requestOtp();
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
        {google === null && <div className="mt-5 h-12 animate-pulse rounded-xl bg-kart-offwhite" />}
        {google && (
          <div className="mt-5">
            <GoogleButton back={back} />
            <p className="mt-4 -mb-2 text-center text-sm text-kart-muted">{t("or")}</p>
          </div>
        )}
        <label className="mt-5 flex h-12 items-center rounded-xl border border-kart-line bg-kart-offwhite focus-within:border-kart-green focus-within:bg-white">
          <span className="border-r border-kart-line px-3 font-semibold">+91</span>
          <input
            ref={phoneRef}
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
        {error && <p className="mt-2 text-sm text-red-600">{t(error)}</p>}
        <button
          type="submit"
          disabled={!isValidPhone(phone) || busy}
          className="mt-4 h-12 w-full rounded-xl bg-kart-green font-semibold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:bg-kart-line disabled:text-kart-muted"
        >
          {t(busy ? "Sending OTP…" : "Continue")}
        </button>
        <p className="mt-3 text-center text-xs text-kart-muted">
          {t("By continuing, you agree to our Terms of Service and Privacy Policy")}
        </p>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (otp.length === OTP_LENGTH && !busy) submitOtp(otp);
      }}
    >
      <button
        type="button"
        onClick={() => {
          reqId.current++;
          setBusy(false);
          setStep("phone");
          setError("");
        }}
        className="mb-2 text-sm font-semibold text-kart-green hover:underline"
      >
        ← {t("Change number")}
      </button>
      <h2 id="login-title" className="text-xl font-bold">
        {t("Enter OTP")}
      </h2>
      <p className="mt-1 text-sm text-kart-muted">
        {t("Sent to")} <strong className="text-kart-ink">+91 {phone}</strong>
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
          if (code.length === OTP_LENGTH && !busy) submitOtp(code);
        }}
        placeholder="• • • • • •"
        aria-label={t("One-time password")}
        className="mt-5 h-14 w-full rounded-xl border border-kart-line bg-kart-offwhite text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-kart-green focus:bg-white"
      />
      {error && <p className="mt-2 text-sm text-red-600">{t(error)}</p>}
      {demoOtp && (
        // Dummy SMS: the server sends the code back so the demo works without a real SMS provider.
        <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 text-xs text-kart-green-deep">
          {t("Demo mode: use OTP")} <strong className="tracking-widest">{demoOtp}</strong>
        </p>
      )}
      <button
        type="submit"
        disabled={otp.length !== OTP_LENGTH || busy}
        className="mt-4 h-12 w-full rounded-xl bg-kart-green font-semibold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:bg-kart-line disabled:text-kart-muted"
      >
        {t(busy ? "Verifying…" : "Verify & continue")}
      </button>
      <div className="mt-3 text-center text-sm">
        {resendIn > 0 ? (
          <span className="text-kart-muted">{t("Resend OTP in {n}s", { n: resendIn })}</span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={requestOtp}
            className="font-semibold text-kart-green hover:underline"
          >
            {t("Resend OTP")}
          </button>
        )}
      </div>
    </form>
  );
}
