"use client";

// What the admin promotes right now: the featured row and the invite offer. Loaded once per visit.
import { useEffect } from "react";
import { create } from "zustand";
import { apiFetch } from "@/lib/backend";

export type PublicPromotions = {
  featured: { title: string; titleTe: string | null; productIds: number[] };
  referral: { referrerReward: number; friendReward: number; minOrder: number } | null;
};

const useStore = create<{ data: PublicPromotions | null; failed: boolean }>()(() => ({ data: null, failed: false }));
let loading = false;

export function usePromotions() {
  useEffect(() => {
    if (loading || useStore.getState().data) return;
    loading = true;
    void apiFetch<PublicPromotions>("/api/promotions").then((r) => {
      loading = false;
      useStore.setState(r.ok ? { data: r.data, failed: false } : { failed: true });
    });
  }, []);
  return useStore();
}
