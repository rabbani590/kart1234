"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import type { ShopKind, ShopView } from "@/lib/shops";
import { useLocation } from "@/lib/store/location";

export type ShopList = { kinds: { id: ShopKind; name: string; icon: string; count: number }[]; shops: ShopView[] };

/** Shops delivering to the picked area. `data` is null until the first answer; `error` when it didn't come. */
export function useShopList({ kind = "", q = "", off = false }: { kind?: string; q?: string; off?: boolean } = {}) {
  const areaId = useLocation((s) => s.area.id);
  const [res, setRes] = useState<{ key: string; data: ShopList | null; error: string } | null>(null);
  const [tries, setTries] = useState(0);
  const key = `${areaId}|${kind}|${q}`;

  useEffect(() => {
    if (off) return;
    let stale = false;
    // Wait for a pause in typing before searching.
    const timer = setTimeout(async () => {
      const query = new URLSearchParams({ areaId, ...(kind ? { kind } : {}), ...(q ? { q } : {}) });
      const r = await apiFetch<ShopList>(`/api/shops?${query}`);
      if (!stale) setRes({ key, data: r.ok ? r.data : null, error: r.ok ? "" : r.error });
    }, q ? 250 : 0);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [areaId, kind, q, key, off, tries]);

  return { data: res?.data ?? null, error: res?.error ?? "", loading: !off && res?.key !== key, retry: () => setTries((n) => n + 1) };
}
