// What the app and the site's /live-map page say to each other (BACKEND.md, "Live map").
import { useEffect, useState } from "react";
import { watchMe, type Place } from "../location";
import type { RiderOrder } from "./types";

export const MAP_HEIGHT = 260;
export const mapPath = (lang: string) => `/live-map?lang=${lang}`;
export const isListening = (raw: unknown) => {
  try {
    return typeof raw === "string" && JSON.parse(raw)?.listening === true;
  } catch {
    return false;
  }
};

/** The message with the store, the customer and this phone's own place; changes as the rider moves. */
export function useMapMessage(o: RiderOrder) {
  const [here, setHere] = useState<Place | null>(null);
  useEffect(() => watchMe(setHere), []);
  const { store, drop } = o;
  return JSON.stringify({
    location: here,
    pickup: store ? { name: store.name, lat: store.lat, lng: store.lng } : null,
    drop: drop ?? null,
    view: "rider",
  });
}
