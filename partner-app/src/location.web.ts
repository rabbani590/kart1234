// Browser version of location.ts: works only while the page is open.
import { request } from "./api";
import { SESSION_KEY, type Session } from "./session";
import { secret } from "./storage";

const EVERY_MS = 15_000;
let watch: number | null = null;
let sentAt = 0;

export function startSharing(_title: string, _body: string): Promise<boolean> {
  if (watch !== null) return Promise.resolve(true);
  if (!("geolocation" in navigator)) return Promise.resolve(false);
  return new Promise((done) => {
    watch = navigator.geolocation.watchPosition(
      async ({ coords }) => {
        done(true);
        if (Date.now() - sentAt < EVERY_MS) return;
        sentAt = Date.now();
        const s = await secret.get(SESSION_KEY);
        const session = s ? (JSON.parse(s) as Session) : null;
        if (session?.role === "rider") await request("POST", "/api/rider/location", { lat: coords.latitude, lng: coords.longitude }, session.token).catch(() => {});
      },
      () => {
        void stopSharing();
        done(false);
      },
      { enableHighAccuracy: true },
    );
  });
}

export async function stopSharing() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
}

export function whereAmI(): Promise<{ lat: number; lng: number }> {
  return new Promise((yes, no) => navigator.geolocation.getCurrentPosition(({ coords }) => yes({ lat: coords.latitude, lng: coords.longitude }), no, { enableHighAccuracy: true, timeout: 20_000 }));
}
