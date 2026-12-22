// Browser-side client for the Pakkinti Basket API (src/app/api). The login cookie is sent
// automatically because the API lives on the same site.

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; error: string; extra?: Record<string, unknown> };

export async function apiFetch<T>(path: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
      headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: data as T };
    const { code = "error", message = "Something went wrong. Please try again.", ...extra } = data?.error ?? {};
    return { ok: false, status: res.status, code, error: message, extra };
  } catch {
    return { ok: false, status: 0, code: "offline", error: "Couldn't reach Pakkinti Basket. Check your internet and try again." };
  }
}
