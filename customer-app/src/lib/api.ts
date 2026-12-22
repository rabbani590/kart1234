// Talks to the Pakkinti Basket server. Every call answers {ok: true, data} or {ok: false, error}, and never throws.
import Constants from "expo-constants";
import { Platform } from "react-native";

// The browser version is served by the Pakkinti Basket website itself; the phone app uses EXPO_PUBLIC_API_URL or the live site.
export const API_URL = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_API_URL || "https://www.pakkintibasket.in").replace(/\/+$/, "");
// The same server under its older address. A phone network that still has a stale entry for the shop's own domain gets
// a parking page there, so the app then uses this one until it is closed.
const BACKUP_URL = Platform.OS === "web" || process.env.EXPO_PUBLIC_API_URL ? null : "https://kart1234.vercel.app";
let base = API_URL;
/** Where the photo of a shop or item is. */
export const photoSrc = (id: string) => `${base}/photos/${id}`;
/** The website address that works on this network, for the pages shown inside the app. */
export const siteUrl = () => base;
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

/** A photo only this customer may see, as an address <Image> can show; null when it can't be loaded. */
export async function apiPhoto(path: string): Promise<string | null> {
  try {
    const res = await fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: "omit" });
    if (!res.ok) return null;
    const data = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(data);
    });
  } catch {
    return null;
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const sent = token;
  const from = base;
  const method = opts.method ?? (opts.body === undefined ? "GET" : "POST");
  const useBackup = () => {
    if (!BACKUP_URL || from === BACKUP_URL) return false;
    base = BACKUP_URL;
    return true;
  };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(from + path, {
      method,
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
    // A web page instead of an answer: the request never reached the shop's server, so sending it again is safe.
    if (!json && res.status < 500 && useBackup()) return api<T>(path, opts);
    const { code = "server_error", message, ...extra } = json?.error ?? {};
    // The login ran out or was ended on the server (not when a different login happened meanwhile).
    if (res.status === 401 && sent && sent === token) onLoggedOut();
    return { ok: false, code, status: res.status, extra, error: message ?? "Something went wrong. Please try again." };
  } catch {
    // Only reads are repeated here: an order may have arrived even though its answer got lost.
    if (method === "GET" && !stop.signal.aborted && useBackup()) {
      const second = await api<T>(path, opts);
      if (!second.ok && second.status === 0) base = from; // no internet at all
      return second;
    }
    return { ok: false, code: "offline", status: 0, extra: {}, error: "Can't reach Pakkinti Basket. Check your internet and try again." };
  } finally {
    clearTimeout(timer);
  }
}
