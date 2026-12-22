// Store pickup: the customer collects the order themselves. No rider and no delivery charge;
// they show their code at the store. The admin can switch it off for every store.
import type { PickupPlace } from "@/lib/orders";
import { areaById } from "./catalog";
import { mainEntry, storeById, allStores, type LocalShop } from "./stores";
import { getSettings } from "./settings";
import { MAIN_STORE } from "./store/types";

/** Where to collect from this seller, or null when pickup is off or the store has no address yet. */
export async function pickupPlace(sellerId: string, local?: LocalShop): Promise<PickupPlace | null> {
  const settings = await getSettings();
  if (!settings.pickup) return null;
  if (sellerId === MAIN_STORE) {
    const main = mainEntry(await allStores());
    const address = settings.pickupAddress || main?.address;
    return address ? { name: main?.name ?? "Pakkinti Basket store", address, phone: settings.storePhone } : null;
  }
  const s = local ?? (await storeById(sellerId));
  if (!s?.address) return null;
  const home = areaById(s.homeAreaId ?? s.areaIds[0] ?? "");
  const lat = s.lat ?? home?.lat;
  const lng = s.lng ?? home?.lng;
  return { name: s.name, address: s.address, phone: s.phone || (local ? "" : settings.storePhone), ...(lat !== undefined && lng !== undefined ? { lat, lng } : {}) };
}
