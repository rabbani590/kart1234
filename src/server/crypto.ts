// HMAC-signed tokens (OTP tickets and login sessions). Stateless, so they keep working
// when Vercel runs several copies of the API at once.
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const DEV_SECRET = "kart-dev-secret-change-me";

// The demo secret is public on GitHub: whoever knows it can sign an admin login. So a site
// with a real database or admin password never uses it, even when KART_SECRET was forgotten.
let made: { from: string; key: string } | null = null;

function secret() {
  if (process.env.KART_SECRET) return process.env.KART_SECRET;
  const from = [process.env.DATABASE_URL || process.env.POSTGRES_URL || "", process.env.ADMIN_PASSWORD || ""].join("\n");
  if (from === "\n") return DEV_SECRET;
  if (made?.from !== from) {
    console.warn("[pakkinti-basket] KART_SECRET is not set; signing logins with a key made from the other private settings. Please set it.");
    made = { from, key: scryptSync(from, "kart-signing-key", 32).toString("hex") };
  }
  return made.key;
}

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
