"use client";

import { useState } from "react";
import { rupee } from "@/lib/format";

export type Bar = { label: string; full: string; total: number; orders: number; bills: number };

/** A round number at or above the highest bar. */
function niceMax(v: number) {
  const step = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return ([1, 2, 3, 4, 5, 6, 8, 10].map((m) => m * step).find((n) => n >= v) ?? v) || 100;
}

/** Sales as one row of columns. Point at a column, or move to it with Tab, to read it; the table has every number. */
export function SalesChart({ bars }: { bars: Bar[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(niceMax(Math.max(...bars.map((b) => b.total))), 100);
  // Dates that fit side by side: about 8, and 4 on a phone.
  const every = Math.ceil(bars.length / 8);
  const everyOnPhone = Math.ceil(bars.length / 4);
  const top = bars.reduce((best, b, i) => (b.total > bars[best].total ? i : best), 0);
  const on = at === null ? null : bars[at];
  const middle = (i: number) => ((i + 0.5) / bars.length) * 100;

  return (
    <div className="flex gap-2 pt-6 text-xs text-kart-muted">
      <div className="relative h-48 w-14 shrink-0 text-right tabular-nums" aria-hidden>
        {[1, 0.5, 0].map((f) => (
          <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>{rupee(max * f)}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-48" onPointerLeave={() => setAt(null)}>
          {[1, 0.5, 0].map((f) => (
            <span key={f} aria-hidden className="absolute inset-x-0 h-px bg-kart-line" style={{ top: `${(1 - f) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex">
            {bars.map((b, i) => (
              <div
                key={b.full}
                role="img"
                tabIndex={0}
                aria-label={`${b.full}: ${rupee(b.total)}, ${b.orders} orders`}
                onPointerEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                onBlur={() => setAt(null)}
                className="flex h-full min-w-0 flex-1 items-end justify-center px-px outline-none focus-visible:bg-kart-mint"
              >
                <span
                  className={`block w-full max-w-6 rounded-t bg-kart-green ${at !== null && at !== i ? "opacity-50" : ""}`}
                  style={{ height: b.total ? `max(2px, ${(b.total / max) * 100}%)` : 0 }}
                />
              </div>
            ))}
          </div>
          {!on && bars[top].total > 0 && (
            <span
              aria-hidden
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full pb-1 font-bold whitespace-nowrap text-kart-ink"
              style={{ left: `clamp(24px, ${middle(top)}%, calc(100% - 24px))`, top: `${(1 - bars[top].total / max) * 100}%` }}
            >
              {rupee(bars[top].total)}
            </span>
          )}
          {on && (
            <div
              className="pointer-events-none absolute z-10 w-36 -translate-x-1/2 -translate-y-full rounded-lg border border-kart-line bg-white p-2 shadow-kart-lg"
              style={{ left: `clamp(72px, ${middle(at!)}%, calc(100% - 72px))`, top: `${Math.max(28, (1 - on.total / max) * 100 - 3)}%` }}
            >
              <b className="block text-base text-kart-ink">{rupee(on.total)}</b>
              <span className="block">{on.full}</span>
              <span className="block">{on.orders} {on.orders === 1 ? "order" : "orders"}{on.bills > 0 && ` · ${rupee(on.bills)} at the counter`}</span>
            </div>
          )}
        </div>
        <div className="flex pt-1.5" aria-hidden>
          {bars.map((b, i) => (
            <span key={b.full} className="relative h-4 min-w-0 flex-1">
              {(i % every === 0 || i % everyOnPhone === 0) && (
                <span className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap ${i % everyOnPhone ? "hidden sm:inline" : i % every ? "sm:hidden" : ""}`}>{b.label}</span>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
