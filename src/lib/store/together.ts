"use client";

import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiFetch } from "@/lib/backend";
import { useUser } from "@/lib/store/user";
import { useRehydrate } from "@/lib/store/wishlist";
import type { TogetherGroup } from "@/lib/together";

// The shared order this shopper is adding items for, until they place their order or leave it.
export const useTogether = create<{ code: string | null; setCode: (code: string | null) => void }>()(
  persist((set) => ({ code: null, setCode: (code) => set({ code }) }), { name: "kart-together", skipHydration: true }),
);

const LOOK_EVERY_MS = 15_000; // neighbours join while the page is open

/** A shared order as it is on the server now. group is undefined while loading, null when there is none. */
export function useTogetherGroup(code: string | null) {
  const phone = useUser((s) => s.user?.phone); // "mine" and "my order" depend on who asks
  const [seen, setSeen] = useState<{ code: string; group: TogetherGroup | null; error: string } | null>(null);
  const look = useCallback(async () => {
    if (!code) return;
    const r = await apiFetch<{ group: TogetherGroup }>(`/api/together/${encodeURIComponent(code)}`);
    if (r.ok) setSeen({ code, group: r.data.group, error: "" });
    else setSeen((s) => (s?.code === code && s.group && r.status !== 404 ? s : { code, group: null, error: r.error })); // offline for a moment: keep the last picture
  }, [code]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [look, phone]);
  const now = code && seen?.code === code ? seen : null;
  return { group: code ? (now ? now.group : undefined) : null, error: now?.error ?? "", look };
}

/** The shared order being shopped for. */
export function useMyTogether() {
  useRehydrate(useTogether);
  const code = useTogether((s) => s.code);
  return useTogetherGroup(code);
}
