"use client";

import { useState } from "react";
import { STAFF } from "@/lib/packer";
import { useStaff } from "@/lib/store/staff";

export function PackerLogin() {
  const signIn = useStaff((s) => s.signIn);
  const [id, setId] = useState(STAFF[0].id);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        if (!(await signIn(id, pin))) setError("Staff ID or PIN is wrong. Try again.");
      }}
      className="mx-auto mt-6 max-w-sm rounded-3xl border border-kart-line bg-white p-6"
    >
      <div className="text-5xl">🧺</div>
      <h1 className="mt-2 text-2xl font-extrabold">Start your shift</h1>
      <p className="mt-1 text-sm text-kart-muted">
        Sign in to pick and pack orders. While you are signed in, new orders wait for you before they go out.
      </p>

      <p className="mt-5 text-sm font-bold">Staff</p>
      <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Staff">
        {STAFF.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={id === s.id}
            onClick={() => setId(s.id)}
            className={`rounded-xl border-[1.5px] px-2 py-2.5 text-sm font-bold ${
              id === s.id ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"
            }`}
          >
            {s.name}
            <span className="block text-xs font-semibold text-kart-muted">{s.id}</span>
          </button>
        ))}
      </div>

      <label className="mt-4 block text-sm font-bold" htmlFor="staff-pin">
        PIN
      </label>
      <input
        id="staff-pin"
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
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
        disabled={pin.length !== 4}
        className="mt-5 w-full rounded-xl bg-kart-green py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark disabled:opacity-50"
      >
        Sign in
      </button>
      <p className="mt-3 text-center text-xs text-kart-muted">Demo PIN for every staff member: 1234</p>
    </form>
  );
}
