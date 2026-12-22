// Push messages to customers' phones through Firebase Cloud Messaging (Android, and
// iPhone via APNs, which Firebase talks to). Until the three FIREBASE_* variables are
// filled in, messages are only written to the server log.
import { createSign } from "node:crypto";
import type { Device } from "./store/types";

export type PushMessage = { title: string; body: string; data: Record<string, string>; channel: "orders" | "offers" };
/** "gone": the app was removed or the token expired, so the device should be forgotten. */
export type PushResult = "sent" | "gone" | "failed";

function account() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const email = process.env.FIREBASE_CLIENT_EMAIL;
  // Hosting dashboards usually keep the key's line breaks as the two characters \n, and
  // the surrounding quotes if they were pasted along.
  const key = process.env.FIREBASE_PRIVATE_KEY?.trim().replace(/^"|"$/g, "").replace(/\\n/g, "\n");
  return projectId && email && key ? { projectId, email, key } : null;
}

export const pushMode = () => (account() ? "firebase" : "dummy");

const g = globalThis as unknown as { __kartFcm?: { token: string; exp: number; email: string } };

// Google access token from the service account key, reused until shortly before it expires.
async function accessToken(a: NonNullable<ReturnType<typeof account>>) {
  const now = Math.floor(Date.now() / 1000);
  if (g.__kartFcm && g.__kartFcm.email === a.email && g.__kartFcm.exp > now + 60) return g.__kartFcm.token;
  const aud = "https://oauth2.googleapis.com/token";
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({
    iss: a.email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud,
    iat: now,
    exp: now + 3600,
  })}`;
  const assertion = `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(a.key, "base64url")}`;
  const res = await fetch(aud, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Firebase sign-in failed (${res.status}). Check the FIREBASE_* variables.`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  g.__kartFcm = { token: t.access_token, exp: now + t.expires_in, email: a.email };
  return t.access_token;
}

export async function sendPush(d: Device, m: PushMessage): Promise<PushResult> {
  const a = account();
  if (!a) {
    console.info(`[push:dummy] ${d.platform} ${d.token.slice(0, 12)}…: ${m.title} - ${m.body}`, m.data);
    return "sent";
  }
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${a.projectId}/messages:send`, {
    method: "POST",
    headers: { authorization: `Bearer ${await accessToken(a)}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: {
        token: d.token, // Firebase accepts registration tokens and the newer installation IDs here
        notification: { title: m.title, body: m.body },
        data: m.data,
        android: { priority: "HIGH", notification: { channel_id: m.channel } },
        apns: { payload: { aps: { sound: "default" } } },
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.ok) return "sent";
  const err = await res.text();
  if (res.status === 404 && err.includes("UNREGISTERED")) return "gone";
  console.warn(`[push] Firebase refused a message (${res.status}): ${err.slice(0, 300)}`);
  return "failed";
}
