"use client";

import { useMandiBoard } from "@/components/mandi/useMandiBoard";
import { rupee } from "@/lib/format";
import { istDate } from "@/lib/data/mandi";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useMandi } from "@/lib/store/mandi";
import { useNow } from "@/lib/store/orders";
import { pushMandi } from "@/lib/store-sync";
import { btnGhost, Card, inputCls, PageHead } from "./ui";

// Store owner types this morning's market rates; the shop's price board shows them.
export function MandiAdmin() {
  const { ready, rows, day } = useMandiBoard({ all: true });
  const saveRate = useMandi((s) => s.setRate);
  const setRate = (day: string, group: string, rate: number | null) => {
    const whole = rate && rate > 0 ? Math.min(10_000, Math.max(1, Math.round(rate))) : null;
    saveRate(day, group, whole);
    pushMandi(group, whole);
  };
  const days = useMandi((s) => s.days);
  const now = useNow();
  if (!ready || !now) return <p className="p-10 text-center text-kart-muted">Loading…</p>;
  const yesterday = days[istDate(now, -1)] ?? {};
  const copyYesterday = () => Object.entries(yesterday).forEach(([g, v]) => setRate(day, g, v));
  const typed = rows.filter((r) => r.fromStore).length;

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Mandi prices"
        sub={`Type this morning's wholesale rate per kg. Shoppers see it next to your price on the "Today's mandi prices" board. ${typed} of ${rows.length} entered for ${day}.`}
        action={
          Object.keys(yesterday).length > 0 && (
            <button type="button" className={btnGhost} onClick={copyYesterday}>
              Copy yesterday&apos;s rates
            </button>
          )
        }
      />
      <Card>
        <div className="hidden grid-cols-[minmax(0,1fr)_130px_90px_70px] gap-2 border-b border-kart-line pb-2 text-xs font-bold text-kart-muted uppercase sm:grid">
          <span>Vegetable</span>
          <span>Mandi ₹/kg</span>
          <span className="text-right">Our ₹/kg</span>
          <span className="text-right">Margin</span>
        </div>
        <ul>
          {rows.map((r) => {
            const margin = Math.round(((r.kartKg - r.today) / r.kartKg) * 100);
            const known = SAMPLE_DATA || r.fromStore;
            return (
              <li key={r.group} className="grid grid-cols-[minmax(0,1fr)_80px_60px] items-center gap-2 border-b border-kart-line py-2 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_130px_90px_70px]">
                <span className="col-span-3 flex min-w-0 items-center gap-2 text-sm font-semibold sm:col-span-1">
                  <span className="text-xl">{r.product.icon}</span>
                  <span className="truncate">{r.product.name}</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  aria-label={`Mandi rate for ${r.product.name}`}
                  placeholder={SAMPLE_DATA ? `${r.today} (sample)` : "Mandi ₹/kg"}
                  value={r.fromStore ? r.today : ""}
                  onChange={(e) => setRate(day, r.group, e.target.value ? Number(e.target.value) : null)}
                  className={inputCls}
                />
                <span className="text-right text-sm font-bold tabular-nums">
                  <span className="block text-[11px] font-semibold text-kart-muted sm:hidden">Our ₹/kg</span>
                  {rupee(r.kartKg)}
                </span>
                <span className={`text-right text-sm font-bold tabular-nums ${!known ? "text-kart-muted" : margin > 45 ? "text-red-600" : margin < 10 ? "text-amber-600" : "text-kart-green-dark"}`}>
                  <span className="block text-[11px] font-semibold text-kart-muted sm:hidden">Margin</span>
                  {known ? `${margin}%` : "–"}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-kart-muted">
          Margin above 45% shows red: shoppers may find the price unfair. {SAMPLE_DATA ? "Empty boxes show a sample rate in the shop." : "Shoppers see only the vegetables you type a rate for."} Change your selling price in Products.
        </p>
      </Card>
    </div>
  );
}
