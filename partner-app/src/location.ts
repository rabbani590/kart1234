// Live location while the rider carries an order. It keeps going when the rider switches to
// Google Maps: Android shows a notification for it, iPhone a blue bar.
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { request } from "./api";
import { SESSION_KEY, type Session } from "./session";
import { secret } from "./storage";

export type Place = { lat: number; lng: number };

const TASK = "kart-rider-location";
const EVERY_MS = 15_000;
let sentAt = 0; // iPhone ignores timeInterval and reports every second

async function send(lat: number, lng: number) {
  const s = await secret.get(SESSION_KEY);
  const session = s ? (JSON.parse(s) as Session) : null;
  if (session?.role === "rider") await request("POST", "/api/rider/location", { lat, lng }, session.token);
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  const last = data?.locations?.at(-1);
  if (error || !last || Date.now() - sentAt < EVERY_MS - 1000) return;
  sentAt = Date.now();
  await send(last.coords.latitude, last.coords.longitude).catch(() => {});
});

/** False when the rider said no to location. Deliveries work without it. */
export async function startSharing(title: string, body: string): Promise<boolean> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return false;
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) return true;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: EVERY_MS,
    distanceInterval: 0,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: title, notificationBody: body, notificationColor: "#0E9F4F", killServiceOnDestroy: true },
  });
  return true;
}

export async function stopSharing() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}

/** Where the phone is now. Throws when location is off, not allowed or takes too long. */
export async function whereAmI(): Promise<Place> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error("no permission");
  const tooSlow = new Promise<never>((_, no) => setTimeout(() => no(new Error("too slow")), 20_000));
  const { coords } = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), tooSlow]);
  return { lat: coords.latitude, lng: coords.longitude };
}

/** Tells where the phone is now and as it moves, while a screen shows it. Silent when location is off or not allowed. */
export function watchMe(onMove: (p: Place) => void): () => void {
  let stopped = false;
  let sub: Location.LocationSubscription | undefined;
  void (async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted || stopped) return;
    sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 }, ({ coords }) => onMove({ lat: coords.latitude, lng: coords.longitude }));
    if (stopped) sub.remove();
  })().catch(() => {});
  return () => {
    stopped = true;
    sub?.remove();
  };
}
