// "Continue with Google", for the website and the phone app alike. It runs in the browser, so one
// Google "Web application" client is enough and the app needs no signing fingerprints.
// 1. The page or app makes a secret (verifier) and opens /api/auth/google/start with its hash.
// 2. Google asks the customer and sends them to /api/auth/google/callback, which passes Google's
//    one-time code on to the page or app that started.
// 3. That one sends the code with its secret to POST /api/auth/google. A code caught by someone
//    else is useless without the secret.
import { createHash } from "node:crypto";
import { SITE_URL } from "@/lib/site";
import { sameText, sha256, sign, verify } from "./crypto";
import { getStore } from "./db";
import { ApiError, clientIp, str } from "./http";
import { identityLoginOn, loginWithIdentity, requireIdentityLogin } from "./identities";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = () => process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token"; // changed only by the tests
const STATE_MINUTES = 15;

const keys = () => {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
};

export const googleLoginOn = () => !!keys() && identityLoginOn();

function needKeys() {
  const k = keys();
  requireIdentityLogin();
  if (!k) throw new ApiError(503, "login_off", "This way to log in is not available yet. Please use your mobile number.");
  return k;
}

/** Exactly this address must be entered at Google ("Authorized redirect URIs"). */
const redirectUri = () => `${SITE_URL.replace(/\/+$/, "")}/api/auth/google/callback`;

// Where the customer goes back to: the website, the app in a browser, or the phone app.
const PLACES = { web: "/login/google", webapp: "/app/google", app: "pakkintibasket://google" };
type Place = keyof typeof PLACES;
const OLD_SITE = "https://kart1234.vercel.app"; // the same site; installed apps may still use it

type State = { kind: "google"; c: string; to: Place; old?: true; e: number };

const readState = (s: unknown) => {
  const t = typeof s === "string" ? verify<State>(s) : null;
  return t?.kind === "google" && t.e > Date.now() ? t : null;
};

/** Google's page, for a customer who pressed the button. */
export function googleStart(req: Request): string {
  const k = needKeys();
  const q = new URL(req.url).searchParams;
  const to = q.get("to") ?? "web";
  const c = q.get("challenge") ?? "";
  if (!Object.hasOwn(PLACES, to)) throw new ApiError(400, "bad_field", "to must be web, webapp or app.");
  if (!/^[\w-]{43}$/.test(c)) throw new ApiError(400, "bad_field", "challenge must be the base64url SHA-256 of the verifier.");
  const old = req.headers.get("host") === new URL(OLD_SITE).host;
  const state: State = { kind: "google", c, to: to as Place, ...(old ? { old } : {}), e: Date.now() + STATE_MINUTES * 60_000 };
  return `${AUTH_URL}?${new URLSearchParams({
    client_id: k.id,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state: sign(state),
    code_challenge: c,
    code_challenge_method: "S256",
    prompt: "select_account", // phones are often shared in a family
  })}`;
}

/** Where to send the customer after Google's page, with the code or the reason there is none. */
export function googleBack(req: Request): string {
  const q = new URL(req.url).searchParams;
  const s = readState(q.get("state"));
  const site = s?.old ? OLD_SITE : SITE_URL.replace(/\/+$/, "");
  const place = PLACES[s?.to ?? "web"];
  const code = q.get("code");
  const answer: Record<string, string> = !s ? { error: "expired" } : code ? { code, state: q.get("state")! } : { error: q.get("error") === "access_denied" ? "cancelled" : "failed" };
  return `${place.startsWith("/") ? site : ""}${place}?${new URLSearchParams(answer)}`;
}

const failed = () => new ApiError(502, "google_failed", "Google login did not work. Please try again.");
const expired = () => new ApiError(400, "google_expired", "This Google login has expired. Please try again.");

/** Trades Google's code for who the customer is, then logs them in or asks for their phone number. */
export async function googleLogin(req: Request, body: Record<string, unknown>) {
  const k = needKeys();
  const code = str(body.code, "code", { max: 1000 });
  const verifier = str(body.verifier, "verifier", { max: 128 });
  const s = readState(body.state);
  if (!s || !sameText(createHash("sha256").update(verifier).digest("base64url"), s.c)) throw expired();
  const tries = await getStore().hit(`google-ip:${sha256(clientIp(req)).slice(0, 32)}`, 3600_000, 120); // mobile networks put many phones behind one address
  if (!tries.ok) throw new ApiError(429, "too_many", "Too many tries. Please try again in an hour.");

  let res: Response;
  try {
    res = await fetch(TOKEN_URL(), {
      method: "POST",
      body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: k.id, client_secret: k.secret, redirect_uri: redirectUri(), code_verifier: verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch (e) {
    console.error("[google] no answer:", (e as Error).name);
    throw failed();
  }
  const data = (await res.json().catch(() => null)) as { id_token?: string; error?: string } | null;
  if (!res.ok || !data?.id_token) {
    if (data?.error === "invalid_grant") throw expired(); // used before, or too old
    // invalid_client: GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is wrong. redirect_uri_mismatch: see redirectUri.
    console.error("[google] login refused:", res.status, data?.error ?? "");
    throw failed();
  }
  // It came straight from Google over https, so its signature needs no check of its own.
  const who = claims(data.id_token);
  if (!who || who.aud !== k.id || !["https://accounts.google.com", "accounts.google.com"].includes(who.iss ?? "") || !who.exp || who.exp * 1000 < Date.now() || typeof who.sub !== "string" || !who.sub) {
    console.error("[google] unexpected answer");
    throw failed();
  }
  if (!who.email || who.email_verified !== true) throw new ApiError(400, "google_no_email", "This Google account has no confirmed email address. Please use your mobile number.");
  return loginWithIdentity({ provider: "google", id: who.sub, email: who.email.toLowerCase().slice(0, 120), name: who.name?.trim().slice(0, 60) || undefined });
}

type Claims = { iss?: string; aud?: string; sub?: string; exp?: number; email?: string; email_verified?: boolean; name?: string };
function claims(idToken: string): Claims | null {
  try {
    return JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
  } catch {
    return null;
  }
}
