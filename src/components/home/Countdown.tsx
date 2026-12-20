"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

// Time left until local midnight, ticking every second. Blank on the server.
export function Countdown() {
  const [left, setLeft] = useState<number | null>(null);
  const t = useT();
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      setLeft(end.getTime() - now.getTime());
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (left === null) return <span className="inline-block w-[84px]" />;
  const s = Math.floor(left / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="rounded-lg bg-kart-ink px-2 py-1 font-mono text-sm font-bold text-white tabular-nums" aria-label={t("Time left today")}>
      {pad(Math.floor(s / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
    </span>
  );
}
