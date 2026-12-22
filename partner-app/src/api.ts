// Calls to the Pakkinti Basket server. On the web version the server is the same site; the phone app
// uses EXPO_PUBLIC_API_URL, or the live site when that is blank.
import { Platform } from "react-native";

export const BASE = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_API_URL || "https://www.pakkintibasket.in").replace(/\/$/, "");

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
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  let res: Response;
  let data;
  try {
    res = await fetch(BASE + path, {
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
    throw new ApiFail(0, "offline", "Couldn't reach Pakkinti Basket. Check your internet and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (res.ok) return data as T;
  const { code = "error", message = "Something went wrong. Please try again.", ...extra } = data?.error ?? {};
  throw new ApiFail(res.status, code, FRIENDLY[code] ?? message, extra);
}
