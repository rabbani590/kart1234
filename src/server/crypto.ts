// HMAC-signed tokens (OTP tickets and login sessions). Stateless, so they keep working
// when Vercel runs several copies of the API at once.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const DEV_SECRET = "kart-dev-secret-change-me";

function secret() {
  const s = process.env.KART_SECRET;
  if (!s && process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.warn("[kart] KART_SECRET is not set; using the built-in demo secret. Set it before real users sign in.");
  }
  return s || DEV_SECRET;
}
let warned = false;

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

export function sign(payload: object): string {
  const body = b64(JSON.stringify(payload));
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verify<T>(token: string | undefined | null): T | null {
  if (!token || typeof token !== "string") return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", secret()).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString()) as T;
  } catch {
    return null;
  }
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function sameText(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
