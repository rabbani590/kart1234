"use client";

import Link from "next/link";
import { serviceAreas } from "@/lib/data/serviceability";
import { rupee } from "@/lib/format";
import { useAreas } from "@/lib/store/areas";
import { useNow, useOrders } from "@/lib/store/orders";
import {
  busy,
  BUSY_FEE,
  BUSY_ORDERS,
  BUSY_WINDOW_MIN,
  hourLabel,
  storeState,
  useSettingsHydrated,
  useStoreSettings,
} from "@/lib/store/store-settings";
import { btnGhost, Card, inputCls, inputFit, PageHead } from "./ui";

const HOURS = Array.from({ length: 24 }, (_, h) => h);

export function StoreSettingsAdmin() {
  const ready = useSettingsHydrated();
  const s = useStoreSettings();
  useAreas((x) => x.added); // the zones list grows with the admin's towns
  const orders = useOrders((x) => x.orders);
  const now = useNow();
  if (!ready || !now) return <p className="p-10 text-center text-kart-muted">Loading…</p>;
  const state = storeState(s, now);
  const isBusy = busy(orders, now);

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Hours, zones & fees"
        sub="What shoppers can order, where we deliver and what extra they pay. Changes apply in the shop at once."
        action={
          <button type="button" className={btnGhost} onClick={s.reset}>
            Reset to defaults
          </button>
        }
      />

      <div
        className={`mb-4 rounded-2xl p-4 font-bold ${state.open ? "bg-kart-mint text-kart-green-dark" : "bg-red-50 text-red-700"}`}
        role="status"
      >
        {state.open
          ? `Store is open now · closes at ${state.closesAt}`
          : state.why === "admin"
            ? "Store is closed (closed by you)"
            : `Store is closed · opens at ${state.opensAt}`}
        {state.late && " · late-night fee is on"}
        {isBusy && s.autoSurge && !s.surgeOn && " · busy-hour fee is on"}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Opening hours (India time)">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="font-semibold">
              Opens
              <select className={`${inputCls} mt-1`} value={s.openHour} onChange={(e) => s.update({ openHour: Number(e.target.value) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-semibold">
              Closes
              <select className={`${inputCls} mt-1`} value={s.closeHour} onChange={(e) => s.update({ closeHour: Number(e.target.value) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs text-kart-muted">Same open and close time means open 24 hours.</p>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5 accent-red-600"
              checked={s.forceClosed}
              onChange={(e) => s.update({ forceClosed: e.target.checked })}
            />
            Close the store now (stops all new orders)
          </label>
        </Card>

        <Card title="Late-night fee">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="font-semibold">
              Starts at
              <select className={`${inputCls} mt-1`} value={s.lateFrom} onChange={(e) => s.update({ lateFrom: Number(e.target.value) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>
            <Money label="Fee" value={s.lateFee} onChange={(v) => s.update({ lateFee: v })} />
          </div>
          <p className="mt-2 text-xs text-kart-muted">Charged from this time until closing. Set ₹0 to turn it off.</p>
        </Card>

        <Card title="Store phone for shoppers">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="font-semibold">
              Call number
              <input className={`${inputCls} mt-1`} value={s.storePhone} inputMode="tel" maxLength={16} onChange={(e) => s.update({ storePhone: e.target.value })} />
            </label>
            <label className="font-semibold">
              WhatsApp number
              <input className={`${inputCls} mt-1`} value={s.whatsapp} inputMode="tel" maxLength={16} onChange={(e) => s.update({ whatsapp: e.target.value })} />
            </label>
          </div>
          <p className="mt-2 text-xs text-kart-muted">The green phone button on every shop page calls or WhatsApps these numbers. Use +91 and the 10-digit number.</p>
        </Card>

        <Card title="Store pickup">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={s.pickup} onChange={(e) => s.update({ pickup: e.target.checked })} />
            Customers can collect their order themselves
          </label>
          <label className="mt-3 block text-sm font-semibold">
            Main store&apos;s address
            <input className={`${inputCls} mt-1`} value={s.pickupAddress} maxLength={200} onChange={(e) => s.update({ pickupAddress: e.target.value })} />
          </label>
          {s.pickup && !s.pickupAddress.trim() && <p className="mt-2 text-sm font-semibold text-amber-800">Fill in the address. Until then customers can&apos;t choose pickup from the main store.</p>}
          <p className="mt-2 text-xs text-kart-muted">
            Shown to customers with a link to the way there. Collected orders have no delivery charge and no rider. Branches and local shops use their own address.
          </p>
        </Card>

        <Card title="Surge fee">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={s.surgeOn} onChange={(e) => s.update({ surgeOn: e.target.checked })} />
            Surge is on now
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Money label="Fee" value={s.surgeFee} onChange={(v) => s.update({ surgeFee: v })} />
            <label className="font-semibold">
              Reason shown
              <input className={`${inputCls} mt-1`} value={s.surgeReason} maxLength={30} onChange={(e) => s.update({ surgeReason: e.target.value })} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={s.autoSurge} onChange={(e) => s.update({ autoSurge: e.target.checked })} />
            Automatic busy-hour fee
          </label>
          <p className="mt-1 text-xs text-kart-muted">
            Adds {rupee(BUSY_FEE)} when {BUSY_ORDERS} or more orders come in within {BUSY_WINDOW_MIN} minutes (when surge is off).
          </p>
        </Card>

        <Card title="Delivery zones" action={<Link href="/admin/towns" className="text-sm font-bold text-kart-green hover:underline">Add a town</Link>}>
          <ul className="divide-y divide-kart-line">
            {serviceAreas.map((a) => {
              const z = s.zones[a.id] ?? { paused: false, fee: 0 };
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1 basis-full sm:basis-0">
                    <b className="block">{a.name}</b>
                    <span className="text-xs text-kart-muted">
                      {a.city} mandal · {a.pincode} · {a.etaMinutes} min
                    </span>
                    {a.villages.length > 1 && <span className="block text-xs text-kart-muted">{a.villages.map(([v]) => v).join(", ")}</span>}
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    Extra ₹
                    <input
                      type="number"
                      min={0}
                      max={200}
                      className={`${inputFit} w-16`}
                      value={z.fee}
                      onChange={(e) => s.setZone(a.id, { fee: clampMoney(e.target.value) })}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => s.setZone(a.id, { paused: !z.paused })}
                    className={`h-9 rounded-lg px-3 text-xs font-bold ${z.paused ? "bg-red-50 text-red-700" : "bg-kart-mint text-kart-green-dark"}`}
                  >
                    {z.paused ? "Paused · resume" : "Delivering · pause"}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}

const clampMoney = (v: string) => Math.max(0, Math.min(200, Math.round(Number(v) || 0)));

function Money({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="font-semibold">
      {label} (₹)
      <input type="number" min={0} max={200} className={`${inputCls} mt-1`} value={value} onChange={(e) => onChange(clampMoney(e.target.value))} />
    </label>
  );
}
