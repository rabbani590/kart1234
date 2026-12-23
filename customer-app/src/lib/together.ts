// Ordering with neighbours: the shared order this customer is adding items for.
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "./api";
import { useSession } from "./session";
import { appStorage } from "./storage";
import type { TogetherGroup } from "./types";

export const useTogether = create<{ code: string | null; setCode: (code: string | null) => void }>()(
  persist((set) => ({ code: null, setCode: (code) => set({ code }) }), { name: "kart-together", storage: appStorage, partialize: (s) => ({ code: s.code }) }),
);

const LOOK_EVERY_MS = 15_000; // neighbours join while the screen is open

/** A shared order as it is on the server now. group is undefined while loading, null when there is none. */
export function useTogetherGroup(code: string | null) {
  const loggedIn = useSession((s) => s.loggedIn); // "mine" and "my order" depend on who asks
  const [seen, setSeen] = useState<{ code: string; group: TogetherGroup | null; error: string } | null>(null);
  const look = useCallback(async () => {
    if (!code) return;
    const r = await api<{ group: TogetherGroup }>(`/api/together/${encodeURIComponent(code)}`);
    if (r.ok) setSeen({ code, group: r.data.group, error: "" });
    else setSeen((s) => (s?.code === code && s.group && r.status !== 404 ? s : { code, group: null, error: r.error })); // offline for a moment: keep the last picture
  }, [code]);
  useFocusEffect(useCallback(() => {
    void loggedIn;
    void look();
    const timer = setInterval(() => void look(), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [look, loggedIn]));
  const now = code && seen?.code === code ? seen : null;
  return { group: code ? (now ? now.group : undefined) : null, error: now?.error ?? "", look };
}

/** The shared order being shopped for, while an order can still go in. */
export function useMyTogether() {
  const code = useTogether((s) => s.code);
  const { group, look } = useTogetherGroup(code);
  return { group: group?.open && !group.myOrderId ? group : null, look };
}

/** The code in a link or a whole message that a neighbour sent, or the code itself. */
export const codeIn = (text: string) => (/code=([A-Za-z0-9]+)/.exec(text)?.[1] ?? text).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
