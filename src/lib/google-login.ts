// "Continue with Google" in the browser. The page goes to Google and comes back to /login/google
// (src/components/auth/GoogleReturn.tsx). The server side is src/server/google.ts.
import type { ApiUser } from "@/lib/auth";
import { apiFetch, type ApiResult } from "@/lib/backend";

const KEY = "kart-google";
type Saved = { verifier: string; back: string };

/** A login that is proven but not linked to a phone number yet. */
export type Join = { joinToken: string; email: string };

let options: Promise<{ google: boolean }> | null = null;

/** Which logins the server offers besides the phone number. A slow or failed answer means none. */
export function loginOptions() {
  options ??= apiFetch<{ google: boolean }>("/api/auth/options").then((r) => {
    if (r.ok) return r.data;
    options = null; // ask again next time
    return { google: false };
  });
  return Promise.race([options, new Promise<{ google: boolean }>((done) => setTimeout(done, 2500, { google: false }))]);
}

/** Google refuses to open inside other apps, such as links opened within Instagram or Facebook. */
export const googleCanOpen = () => !/; wv\)|FBAN|FBAV|Instagram/.test(navigator.userAgent);

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function openGoogle(back: string) {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  sessionStorage.setItem(KEY, JSON.stringify({ verifier, back } satisfies Saved));
  window.location.assign(`/api/auth/google/start?to=web&challenge=${challenge}`);
}

/** What was kept when leaving for Google. Works once. */
export function takeSaved(): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Saved | null;
    sessionStorage.removeItem(KEY);
    return saved;
  } catch {
    return null;
  }
}

export type GoogleAnswer = { needPhone: false; user: ApiUser } | ({ needPhone: true; name: string | null } & Join);

export const finishGoogle = (code: string, state: string, verifier: string): Promise<ApiResult<GoogleAnswer>> => apiFetch("/api/auth/google", { body: { code, state, verifier } });
