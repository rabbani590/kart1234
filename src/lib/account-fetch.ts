"use client";

import { apiFetch, type ApiResult } from "@/lib/backend";
import { useUser } from "@/lib/store/user";

/**
 * apiFetch for the logged-in person's own data. If they log out (or someone else logs in)
 * while it is on its way, the answer is dropped, so it can't show up for the next person.
 */
export async function accountFetch<T>(path: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  const phone = useUser.getState().user?.phone;
  const r = await apiFetch<T>(path, init);
  if (useUser.getState().user?.phone === phone) return r;
  return { ok: false, status: 0, code: "account_changed", error: "Please log in to continue." };
}
