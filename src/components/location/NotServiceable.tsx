"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { requestNotify } from "@/lib/api";
import { serviceMandals } from "@/lib/data/serviceability";
import { useAreas } from "@/lib/store/areas";
import { useLocation } from "@/lib/store/location";
import { useT } from "@/lib/i18n";

export function NotServiceable() {
  const params = useSearchParams();
  // Re-mount the form when the location changes, so an earlier "thanks" doesn't carry over.
  return <NotServiceableView key={params.toString()} params={params} />;
}

function NotServiceableView({ params }: { params: URLSearchParams }) {
  const pincode = params.get("pincode") ?? undefined;
  const lat = params.get("lat") ? Number(params.get("lat")) : undefined;
  const lng = params.get("lng") ? Number(params.get("lng")) : undefined;
  const setOpen = useLocation((s) => s.setOpen);
  useAreas((s) => s.added); // towns the admin added are named too
  const t = useT();
  const [contact, setContact] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const valid = /^[6-9]\d{9}$/.test(contact.trim()) || /^\S+@\S+\.\S+$/.test(contact.trim());

  return (
    <div className="mx-auto max-w-md py-14 text-center">
      <div className="text-7xl" aria-hidden>
        🛵
      </div>
      <h1 className="mt-4 text-2xl font-extrabold">{t("We don't deliver here yet")}</h1>
      <p className="mt-2 text-kart-muted">
        {pincode ? t("Pakkinti Basket isn't available at {pin} yet.", { pin: pincode }) : t("Pakkinti Basket isn't available at your location yet.")}{" "}
        {t("We deliver in {places}.", { places: serviceMandals.map((m) => t(m)).join(", ") })}
      </p>

      {done ? (
        <p role="status" className="mt-6 rounded-xl bg-kart-mint px-4 py-3 font-semibold text-kart-green-dark">
          {pincode
            ? t("Thanks! We'll let you know as soon as we start delivering to {pin}.", { pin: pincode })
            : t("Thanks! We'll let you know as soon as we start delivering near you.")}
        </p>
      ) : (
        <form
          className="mt-6 text-left"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valid) {
              setError("Enter a 10-digit mobile number or an email address.");
              return;
            }
            const res = await requestNotify(contact.trim(), { pincode, lat, lng });
            if (res.ok) setDone(true);
            else setError("We couldn't save your request. Please try again.");
          }}
        >
          <label htmlFor="notify" className="text-sm font-semibold">
            {t("Notify me when Pakkinti Basket arrives")}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="notify"
              value={contact}
              onChange={(e) => {
                setContact(e.target.value);
                setError("");
              }}
              placeholder={t("Mobile number or email")}
              autoComplete="email"
              className="h-12 min-w-0 flex-1 rounded-xl border border-kart-line bg-kart-offwhite px-4 outline-none focus:border-kart-green focus:bg-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-kart-green px-5 font-bold text-white hover:bg-kart-green-dark"
            >
              {t("Notify me")}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-600">
              {t(error)}
            </p>
          )}
        </form>
      )}

      <div className="mt-8 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-xl border border-kart-green px-5 py-3 font-bold text-kart-green-dark hover:bg-kart-mint"
        >
          {t("Change location")}
        </button>
        <Link href="/" className="rounded-xl px-5 py-3 font-bold text-kart-muted hover:bg-kart-offwhite">
          {t("Browse anyway")}
        </Link>
      </div>
    </div>
  );
}
