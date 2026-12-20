"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MOCK_OTP, OTP_LENGTH, RESEND_SECONDS, isValidPhone, sendOtp, verifyOtp } from "@/lib/auth";
import { useUser } from "@/lib/store/user";

type Step = "phone" | "otp";

export function LoginModal() {
  const open = useUser((s) => s.loginOpen);
  const setOpen = useUser((s) => s.setLoginOpen);

  // Load the saved user from localStorage after the first render.
  useEffect(() => {
    useUser.persist.rehydrate();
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
        className="relative w-full max-w-[420px] rounded-t-2xl bg-white p-6 shadow-kart-lg sm:rounded-2xl"
      >
        <button
          type="button"
          aria-label="Close login"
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

function LoginFlow() {
  const login = useUser((s) => s.login);
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const requestOtp = async () => {
    setBusy(true);
    setError("");
    const res = await sendOtp(phone);
    setBusy(false);
    if (!res.ok) return setError(res.error ?? "Could not send OTP");
    setStep("otp");
    setOtp("");
    setResendIn(RESEND_SECONDS);
    setTimeout(() => otpRef.current?.focus(), 0);
  };

  const submitOtp = async (code: string) => {
    setBusy(true);
    setError("");
    const res = await verifyOtp(phone, code);
    setBusy(false);
    if (!res.ok) {
      setOtp("");
      return setError(res.error ?? "Could not verify OTP");
    }
    login({ phone });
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
          Log in or sign up
        </h2>
        <p className="mt-1 text-sm text-kart-muted">Groceries delivered in 10 minutes</p>
        <label className="mt-5 flex h-12 items-center rounded-xl border border-kart-line bg-kart-offwhite focus-within:border-kart-green focus-within:bg-white">
          <span className="border-r border-kart-line px-3 font-semibold">+91</span>
          <input
            autoFocus
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
              setError("");
            }}
            placeholder="Enter mobile number"
            aria-label="Mobile number"
            className="h-full flex-1 bg-transparent px-3 text-base outline-none"
          />
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={!isValidPhone(phone) || busy}
          className="mt-4 h-12 w-full rounded-xl bg-kart-green font-semibold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:bg-kart-line disabled:text-kart-muted"
        >
          {busy ? "Sending OTP…" : "Continue"}
        </button>
        <p className="mt-3 text-center text-xs text-kart-muted">
          By continuing, you agree to our Terms of Service and Privacy Policy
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
          setStep("phone");
          setError("");
        }}
        className="mb-2 text-sm font-semibold text-kart-green hover:underline"
      >
        ← Change number
      </button>
      <h2 id="login-title" className="text-xl font-bold">
        Enter OTP
      </h2>
      <p className="mt-1 text-sm text-kart-muted">
        Sent to <strong className="text-kart-ink">+91 {phone}</strong>
      </p>
      <input
        ref={otpRef}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={OTP_LENGTH}
        value={otp}
        onChange={(e) => {
          const code = e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH);
          setOtp(code);
          setError("");
          if (code.length === OTP_LENGTH && !busy) submitOtp(code);
        }}
        placeholder="• • • • • •"
        aria-label="One-time password"
        className="mt-5 h-14 w-full rounded-xl border border-kart-line bg-kart-offwhite text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-kart-green focus:bg-white"
      />
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 text-xs text-kart-green-deep">
        Demo mode: use OTP <strong>{MOCK_OTP}</strong>
      </p>
      <button
        type="submit"
        disabled={otp.length !== OTP_LENGTH || busy}
        className="mt-4 h-12 w-full rounded-xl bg-kart-green font-semibold text-white hover:bg-kart-green-dark disabled:cursor-not-allowed disabled:bg-kart-line disabled:text-kart-muted"
      >
        {busy ? "Verifying…" : "Verify & continue"}
      </button>
      <div className="mt-3 text-center text-sm">
        {resendIn > 0 ? (
          <span className="text-kart-muted">Resend OTP in {resendIn}s</span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={requestOtp}
            className="font-semibold text-kart-green hover:underline"
          >
            Resend OTP
          </button>
        )}
      </div>
    </form>
  );
}
