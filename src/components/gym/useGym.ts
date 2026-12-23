"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { accountFetch } from "@/lib/account-fetch";
import type { Coupon } from "@/lib/checkout/coupons";
import { useUser } from "@/lib/store/user";

/** The gym this customer belongs to and its group price (GET /api/me/gym). */
export type MyGym = { on: boolean; gym: { name: string; active: boolean } | null; price: Coupon | null };
export const useGymStore = create<{ phone: string | null; data: MyGym | null }>()(() => ({ phone: null, data: null }));

export function useGym(): MyGym | null {
  const phone = useUser((s) => s.user?.phone ?? null);
  const s = useGymStore();
  useEffect(() => {
    if (!phone) return;
    void accountFetch<MyGym>("/api/me/gym").then((r) => r.ok && useGymStore.setState({ phone, data: r.data }));
  }, [phone]);
  return phone && s.phone === phone ? s.data : null;
}
