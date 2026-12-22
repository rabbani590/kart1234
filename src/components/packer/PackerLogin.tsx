"use client";

import { useState } from "react";
import { useStaff } from "@/lib/store/staff";

export function PackerLogin() {
  const signIn = useStaff((s) => s.signIn);
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        setError((await signIn(id, pin)) ?? "");
      }}
      className="mx-auto mt-6 max-w-sm rounded-3xl border border-kart-line bg-white p-6"
    >
      <div className="text-5xl">🧺</div>
      <h1 className="mt-2 text-2xl font-extrabold">Start your shift</h1>
      <p className="mt-1 text-sm text-kart-muted">
        Sign in to pick and pack orders. While you are signed in, new orders wait for you before they go out.
      </p>

      <label className="mt-5 block text-sm font-bold" htmlFor="staff-id">
        Staff ID
      </label>
      <input
        id="staff-id"
        autoCapitalize="characters"
        autoComplete="username"
        value={id}
        onChange={(e) => {
          setId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10));
          setError("");
        }}
        className="mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3 text-center text-xl font-bold tracking-widest outline-none focus:border-kart-green"
        placeholder="PK04"
      />

      <label className="mt-4 block text-sm font-bold" htmlFor="staff-pin">
        PIN
      </label>
      <input
        id="staff-pin"
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={pin}
        onChange={(e) => {
          setPin(e.target.value.replace(/\D/g, ""));
          setError("");
        }}
        className="mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-kart-green"
        placeholder="••••"
      />
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={!id || pin.length < 4}
        className="mt-5 w-full rounded-xl bg-kart-green py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark disabled:opacity-50"
      >
        Sign in
      </button>
      <p className="mt-3 text-center text-xs text-kart-muted">Ask the store admin for your staff ID and PIN.</p>
    </form>
  );
}
