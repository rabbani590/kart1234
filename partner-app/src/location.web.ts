// Browser version of location.ts: works only while the page is open.
import { request } from "./api";
import { SESSION_KEY, type Session } from "./session";
import { secret } from "./storage";

export type Place = { lat: number; lng: number };

const EVERY_MS = 15_000;
let watch: number | null = null;
let sentAt = 0;

const waiting = new Set<() => void>();

export async function mayLocate() {
  const p = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null);
  return p?.state === "granted";
}

export async function askToLocate(): Promise<boolean> {
  const ok = await whereAmI().then(() => true, mayLocate); // allowed, even when no place was found
  if (ok) waiting.forEach((go) => go());
  return ok;
}

export async function startSharing(_title: string, _body: string): Promise<boolean> {
  if (watch !== null) return true;
  if (!(await mayLocate())) return false;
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
      (e) => {
        if (e.code === e.PERMISSION_DENIED) void stopSharing(); // otherwise keep trying: the signal comes back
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

export function whereAmI(): Promise<Place> {
  return new Promise((yes, no) => navigator.geolocation.getCurrentPosition(({ coords }) => yes({ lat: coords.latitude, lng: coords.longitude }), no, { enableHighAccuracy: true, timeout: 20_000 }));
}

export function watchMe(onMove: (p: Place) => void): () => void {
  let stopped = false;
  let id: number | undefined;
  const go = async () => {
    if (!(await mayLocate())) return void waiting.add(go);
    if (stopped || id !== undefined) return;
    id = navigator.geolocation.watchPosition(({ coords }) => onMove({ lat: coords.latitude, lng: coords.longitude }), () => {}, { enableHighAccuracy: true, maximumAge: 15_000 });
  };
  void go();
  return () => {
    stopped = true;
    waiting.delete(go);
    if (id !== undefined) navigator.geolocation.clearWatch(id);
  };
}
