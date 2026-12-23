"use client";

import { useCallback, useEffect, useState } from "react";
import { accountFetch } from "@/lib/account-fetch";
import { useLocation } from "@/lib/store/location";
import { useUser } from "@/lib/store/user";
import type { Product } from "@/lib/types";

export type LowItem = { key: string; name: string; icon: string | null; product: Product | null; qty: number; everyDays: number; lastAt: number; dueAt: number };
export type RunningLow = { on: boolean; alerts: boolean; items: LowItem[]; next: LowItem[]; never: { key: string; name: string }[]; learning: boolean; started: boolean };

/** What this customer is running low on. `data` stays null until it has come, or while nobody is logged in. */
export function useRunningLow() {
  const phone = useUser((s) => s.user?.phone);
  const area = useLocation((s) => s.area.id);
  const [got, setGot] = useState<{ phone: string; data: RunningLow } | null>(null);
  const [error, setError] = useState("");
  const path = `/api/me/running-low?areaId=${encodeURIComponent(area)}`;

  const load = useCallback(async (body?: object) => {
    if (!phone) return false;
    const r = await accountFetch<RunningLow>(path, body ? { method: "PATCH", body } : undefined);
    setError(r.ok ? "" : r.error);
    if (r.ok) setGot({ phone, data: r.data });
    return r.ok;
  }, [phone, path]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return { phone, data: got && got.phone === phone ? got.data : null, error, change: load };
}
