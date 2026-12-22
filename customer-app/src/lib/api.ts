// Talks to the Pakkinti Basket server. Every call answers {ok: true, data} or {ok: false, error}, and never throws.
import Constants from "expo-constants";
import { Platform } from "react-native";

// The browser version is served by the Pakkinti Basket website itself; the phone app uses EXPO_PUBLIC_API_URL or the live site.
export const API_URL = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_API_URL || "https://kart1234.vercel.app").replace(/\/+$/, "");
export const APP_VERSION = Constants.expoConfig?.version ?? "1.0.0";
export const PLATFORM = Platform.OS === "ios" ? "ios" : "android";

export type ApiFail = { ok: false; code: string; error: string; status: number; extra: Record<string, unknown> };
export type ApiResult<T> = { ok: true; data: T } | ApiFail;

let token: string | null = null;
let onLoggedOut: () => void = () => {};
export const setToken = (t: string | null) => {
  token = t;
};
export const hasToken = () => !!token;
export const whenLoggedOut = (fn: () => void) => {
  onLoggedOut = fn;
};

const TIMEOUT_MS = 20_000;

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const sent = token;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API_URL + path, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: {
        Accept: "application/json",
        ...(opts.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(sent ? { Authorization: `Bearer ${sent}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: stop.signal,
      credentials: "omit",
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, data: json as T };
    const { code = "server_error", message, ...extra } = json?.error ?? {};
    // The login ran out or was ended on the server (not when a different login happened meanwhile).
    if (res.status === 401 && sent && sent === token) onLoggedOut();
    return { ok: false, code, status: res.status, extra, error: message ?? "Something went wrong. Please try again." };
  } catch {
    return { ok: false, code: "offline", status: 0, extra: {}, error: "Can't reach Pakkinti Basket. Check your internet and try again." };
  } finally {
    clearTimeout(timer);
  }
}
