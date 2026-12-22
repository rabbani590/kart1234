// The rider on the map, and marking the house on the map.
import * as Location from "expo-location";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { Area, GeoPoint } from "@/lib/types";
import { MapPage } from "./map-page";
import type { MapMessage } from "./map-page.types";
import { Btn, Card, Notice, Txt } from "./ui";

/** GET /api/orders/:id/rider */
export type RiderNow = {
  assigned: boolean;
  rider: { name: string; phone: string; rating: number; vehicle: string } | null;
  location: (GeoPoint & { at: number }) | null; // null when the rider's phone sent nothing for 5 minutes
  pickup?: (GeoPoint & { name?: string }) | null;
  drop?: (GeoPoint & { exact: boolean }) | null; // not exact: the middle of the village
  etaMinutes?: number | null; // a rough estimate by distance
};

export function RiderMap({ data }: { data: RiderNow }) {
  const t = useT();
  const { location, pickup = null, drop = null } = data;
  if (!location && !pickup && !drop) return null;
  return (
    <View style={{ gap: 6 }}>
      <MapPage data={{ location, pickup, drop }} height={290} />
      {!location && <Txt size={12} color={C.muted}>{t("The rider's phone isn't sending its location right now.")}</Txt>}
      {drop && !drop.exact && <Txt size={12} color={C.muted}>{t("Your house isn't marked on the map, so it shows the middle of your area.")}</Txt>}
    </View>
  );
}

// Browsers would otherwise give any older position. Phones ignore these two.
const FRESH = { maximumAge: 0, timeout: 15_000 };

/** Optional: the exact house, so the rider and the live map don't have to guess from the address. */
export function MarkHouse({ spot, area, onChange }: { spot: GeoPoint | null; area: Area | undefined; onChange: (s: GeoPoint | null) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [mark, setMark] = useState<GeoPoint | null>(null); // where the phone is, until the map page has checked it
  const [error, setError] = useState("");
  const { lat, lng } = area ?? {};
  const data = useMemo(() => ({ view: "pick", center: { lat, lng }, spot, ...(mark ? { mark } : {}) }), [lat, lng, spot, mark]);
  if (lat === undefined || lng === undefined) return null; // the area's place comes with the next refresh

  function answer(m: MapMessage) {
    if (!m.pick && !m.tooFar) return;
    setMark(null);
    setError(m.tooFar ? "That place is too far from this address." : "");
    if (m.pick) onChange(m.pick);
  }

  async function here() {
    setFinding(true);
    setError("");
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) throw new Error("not allowed");
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, ...FRESH });
      setMark({ lat: coords.latitude, lng: coords.longitude });
    } catch {
      setError("We couldn't get your location. Tap the map instead.");
    } finally {
      setFinding(false);
    }
  }

  return (
    <Card style={{ gap: 10, backgroundColor: C.mint }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt bold>{spot ? `✓ ${t("Your house is marked on the map")}` : `📍 ${t("Mark your house on the map (optional)")}`}</Txt>
          <Txt size={12} color={C.muted}>{t("It helps the rider find you.")}</Txt>
        </View>
        {!open && <Btn small kind="plain" title={t("Open map")} onPress={() => setOpen(true)} />}
      </View>
      {open && (
        <>
          <Txt size={13}>{t("Tap the map where the house is.")}</Txt>
          <MapPage data={data} height={300} pan onMessage={answer} />
          <Btn small kind="plain" icon="locate" title={t(finding ? "Finding you…" : "I'm at this house now")} busy={finding} onPress={() => void here()} />
          {spot && <Btn small kind="plain" title={t("Remove the mark")} onPress={() => onChange(null)} />}
        </>
      )}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
    </Card>
  );
}
