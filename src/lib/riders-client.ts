"use client";

// Riders for the web admin, straight from the server (nothing is kept on the device).
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";

export type Pay = { deliveries: number; pay: number; tips: number; bonus: number; km: number; total: number };
export type StoreRider = {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  online: boolean;
  active: boolean;
  demo: boolean;
  storeId: string; // "main" or a store the admin created
  openOrders: string[];
  cashInHand: number;
  today: Pay;
  week: Pay;
  month: Pay;
  due: number; // earned but not paid yet
};

export function useRiders() {
  const [riders, setRiders] = useState<StoreRider[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<{ riders: StoreRider[] }>("/api/admin/riders");
    if (r.ok) setRiders(r.data.riders);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
    const timer = setInterval(load, 20_000);
    return () => clearInterval(timer);
  }, [load]);
  return { riders, error, load };
}
