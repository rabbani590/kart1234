import type { ServiceArea } from "@/lib/types";

// Mock delivery zone for launch: Vuyyuru, Andhra Pradesh and nearby towns.
// Replace with the real serviceability API when the backend exists.
export const VUYYURU_CENTER = { lat: 16.3667, lng: 80.8442 };
export const SERVICE_RADIUS_KM = 12;

export const serviceAreas: ServiceArea[] = [
  { id: "vuyyuru-town", name: "Vuyyuru Town", city: "Vuyyuru", pincode: "521165", etaMinutes: 10 },
  { id: "vuyyuru-kcp", name: "KCP Colony", city: "Vuyyuru", pincode: "521165", etaMinutes: 12 },
  { id: "vuyyuru-bus-stand", name: "Bus Stand Area", city: "Vuyyuru", pincode: "521165", etaMinutes: 10 },
  { id: "kankipadu", name: "Kankipadu", city: "Kankipadu", pincode: "521151", etaMinutes: 20 },
  { id: "pamarru", name: "Pamarru", city: "Pamarru", pincode: "521157", etaMinutes: 20 },
];
