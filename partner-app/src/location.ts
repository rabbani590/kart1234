// Live location while the rider carries an order. It keeps going when the rider switches to
// Google Maps: Android shows a notification for it, iPhone a blue bar.
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Linking, PermissionsAndroid, Platform } from "react-native";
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

/** Screens that want to show where the phone is, once the rider allows it. */
const waiting = new Set<() => void>();

export const mayLocate = async () => (await Location.getForegroundPermissionsAsync()).granted;

/** The phone's own question. Show LocationAsk.tsx first: Google wants the reason told before it. */
export async function askToLocate(): Promise<boolean> {
  const p = await Location.requestForegroundPermissionsAsync();
  if (p.granted) {
    // From Android 13 the notification that location is being shared shows only when allowed.
    if (Platform.OS === "android" && Platform.Version >= 33) await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(() => {});
    waiting.forEach((go) => go());
  } else if (!p.canAskAgain) await Linking.openSettings(); // the phone no longer shows the question
  return p.granted;
}

/** False when location isn't allowed. Deliveries work without it. */
export async function startSharing(title: string, body: string): Promise<boolean> {
  if (!(await mayLocate())) return false;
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
  const start = async () => {
    if (!(await mayLocate())) return void waiting.add(go);
    if (stopped || sub) return;
    sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 }, ({ coords }) => onMove({ lat: coords.latitude, lng: coords.longitude }));
    if (stopped) sub.remove();
  };
  const go = () => void start().catch(() => {});
  go();
  return () => {
    stopped = true;
    waiting.delete(go);
    sub?.remove();
  };
}
