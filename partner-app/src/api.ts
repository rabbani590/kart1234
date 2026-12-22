// Calls to the Pakkinti Basket server. On the web version the server is the same site; the phone app
// uses EXPO_PUBLIC_API_URL, or the live site when that is blank.
import { Platform } from "react-native";

export const BASE = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_API_URL || "https://www.pakkintibasket.in").replace(/\/$/, "");
// The same server under its older address. A network that still has a stale entry for the shop's own domain
// shows a parking page there, so the app then uses this one until it is closed.
const BACKUP = Platform.OS === "web" || process.env.EXPO_PUBLIC_API_URL ? null : "https://kart1234.vercel.app";
let base = BASE;
/** The address in use now, for showing one of the site's pages. */
export const serverBase = () => base;

/** Where a public photo (shop logo, item) is. */
export const photoSrc = (id: string | undefined) => (id ? `${base}/photos/${id}` : undefined);

export class ApiFail extends Error {
  constructor(
    public status: number, // 0 = no internet
    public code: string,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

// Server messages written for developers, in words for the person.
const FRIENDLY: Record<string, string> = { code_locked: 'Too many wrong codes. Tap "Customer has no code", or ask the store.' };
const TIMEOUT_MS = 20_000;

export async function request<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  const from = base;
  const canUseBackup = BACKUP !== null && from !== BACKUP;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  let res: Response;
  let data;
  try {
    res = await fetch(from + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: stop.signal,
      cache: "no-store",
    });
    data = await res.json().catch(() => null);
  } catch {
    // Only reads are repeated here: a delivery step may have arrived even though its answer got lost.
    if (canUseBackup && method === "GET" && !stop.signal.aborted) {
      base = BACKUP;
      try {
        return await request<T>(method, path, body, token);
      } catch (e) {
        if (e instanceof ApiFail && e.status === 0) base = from; // no internet at all
        throw e;
      }
    }
    throw new ApiFail(0, "offline", "Couldn't reach Pakkinti Basket. Check your internet and try again.");
  } finally {
    clearTimeout(timer);
  }
  // A web page instead of an answer: the request never reached our server, so sending it again is safe.
  if (canUseBackup && data === null && res.status < 500) {
    base = BACKUP;
    return request<T>(method, path, body, token);
  }
  if (res.ok) return data as T;
  const { code = "error", message = "Something went wrong. Please try again.", ...extra } = data?.error ?? {};
  throw new ApiFail(res.status, code, FRIENDLY[code] ?? message, extra);
}
