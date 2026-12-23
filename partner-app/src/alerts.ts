// Alerts on the phone, also with the app closed: Firebase brings them, Android shows them.
import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";
import { Linking, Platform } from "react-native";

// An alert that comes in while the app is open is shown too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** The names are the server's (src/server/push.ts). Android keeps a channel's sound for good: a new sound needs a new name. */
async function makeChannels() {
  await Notifications.setNotificationChannelAsync("new_orders", {
    name: "New orders",
    importance: Notifications.AndroidImportance.MAX,
    sound: "new_order.wav", // rings for 5 seconds
    vibrationPattern: [0, 600, 300, 600, 300, 600, 300, 600],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync("orders", { name: "Order updates", importance: Notifications.AndroidImportance.HIGH, sound: "default" });
}

export type AlertState = "on" | "ask" | "blocked" | "none"; // none: this device has no alerts (browser)

/** What a message from our server carries (src/server/push.ts). */
export type AlertData = Record<string, string | undefined>;

const android = Platform.OS === "android"; // no iPhone app yet

/** "blocked": the phone no longer shows its question, so it has to be allowed in the phone's settings. */
export async function alertState(): Promise<AlertState> {
  if (!android) return "none";
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "on" : p.canAskAgain ? "ask" : "blocked";
}

/** The phone's own question, or its settings page when it no longer asks. */
export async function askForAlerts(): Promise<AlertState> {
  const now = await alertState();
  if (now === "blocked") await Linking.openSettings();
  if (now !== "ask") return now;
  await makeChannels(); // Android 13 asks only for an app that has a channel
  await Notifications.requestPermissionsAsync();
  return alertState();
}

let known: string | null = null; // this phone's address at Firebase, once asked for
let leaving: Promise<unknown> = Promise.resolve();

/** This phone's address for alerts; null when alerts are not allowed or Firebase can't be reached. */
export async function phoneAddress(): Promise<string | null> {
  try {
    if ((await alertState()) !== "on") return null;
    await leaving; // a login right after a logout must not get the address that is being deleted
    await makeChannels();
    known = (await Notifications.getDevicePushTokenAsync()).data as string;
    return known;
  } catch (e) {
    console.warn("[alerts] no address for this phone", e);
    return null;
  }
}

/** On logging out: gives back the address to remove on the server, and ends it at Firebase in case that fails. */
export function forgetPhone(): string | null {
  const old = known;
  known = null;
  if (android) leaving = Notifications.unregisterForNotificationsAsync().catch(() => {});
  return old;
}

/** Calls onTap when the person taps an alert, also when that opened the app, and onArrive when one comes in while the app is open. */
export function useAlerts(onTap: (d: AlertData) => void, onArrive?: () => void) {
  const latest = useRef({ onTap, onArrive });
  useEffect(() => {
    latest.current = { onTap, onArrive };
  });
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    Notifications.clearLastNotificationResponse(); // once is enough
    latest.current.onTap((tapped.notification.request.content.data ?? {}) as AlertData);
  }, [tapped]);
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => latest.current.onArrive?.());
    return () => sub.remove();
  }, []);
}
