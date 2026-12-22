// The live delivery map: which points it shows and rough distances. The map pictures are
// free, from OpenFreeMap (no account or key); src/components/map/LiveMap.tsx draws them.
import { distanceKm } from "@/lib/api";
import type { GeoPoint, ServiceArea } from "@/lib/types";

export type MapPoint = GeoPoint & {
  id: string;
  kind: "rider" | "shop" | "home";
  label: string;
};

/** What GET /api/orders/:id/rider says about the places of a delivery. */
export type DeliveryPlaces = {
  location: (GeoPoint & { at?: number }) | null;
  pickup: (GeoPoint & { name?: string }) | null;
  drop: (GeoPoint & { exact: boolean }) | null;
};

const ROAD = 1.3; // roads are longer than a straight line
const KM_PER_HOUR = 22; // a scooter through town and village roads, a guess until real trips are timed
const MAX_KM_FROM_AREA = 8;

/** Rough minutes to go. There is no free road routing, so always show it as an estimate. */
export const minutesAway = (from: GeoPoint, to: GeoPoint) =>
  Math.max(1, Math.round(((distanceKm(from.lat, from.lng, to.lat, to.lng) * ROAD) / KM_PER_HOUR) * 60) + 1);

/** Whether a marked house can belong to this delivery area. */
export const nearArea = (p: GeoPoint, area: ServiceArea) => distanceKm(p.lat, p.lng, area.lat, area.lng) <= MAX_KM_FROM_AREA;

/** The markers of one delivery. `t` translates; for the rider's own app the words change sides. */
export function deliveryPoints(d: DeliveryPlaces, t: (en: string) => string, forRider = false): MapPoint[] {
  const points: MapPoint[] = [];
  if (d.pickup) points.push({ id: "shop", kind: "shop", lat: d.pickup.lat, lng: d.pickup.lng, label: d.pickup.name ? t(d.pickup.name) : t("Store") });
  if (d.drop) points.push({ id: "home", kind: "home", lat: d.drop.lat, lng: d.drop.lng, label: t(forRider ? (d.drop.exact ? "Customer" : "Customer's village") : d.drop.exact ? "Home" : "Your area") });
  if (d.location) points.push({ id: "rider", kind: "rider", lat: d.location.lat, lng: d.location.lng, label: t(forRider ? "You" : "Rider") });
  return points;
}
