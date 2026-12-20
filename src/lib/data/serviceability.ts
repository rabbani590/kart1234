import type { ServiceArea } from "@/lib/types";

// Mock delivery zone for launch: Vuyyuru, Andhra Pradesh and nearby towns.
// Replace with the real serviceability API when the backend exists.
// A GPS point is serviceable when it is within SERVICE_RADIUS_KM of an area's centre.
export const SERVICE_RADIUS_KM = 6;

export const serviceAreas: ServiceArea[] = [
  { id: "vuyyuru-town", name: "Vuyyuru Town", city: "Vuyyuru", pincode: "521165", etaMinutes: 10, lat: 16.3667, lng: 80.8442 },
  { id: "vuyyuru-kcp", name: "KCP Colony", city: "Vuyyuru", pincode: "521165", etaMinutes: 12, lat: 16.3712, lng: 80.8521 },
  { id: "vuyyuru-bus-stand", name: "Bus Stand Area", city: "Vuyyuru", pincode: "521165", etaMinutes: 10, lat: 16.3631, lng: 80.8398 },
  { id: "kankipadu", name: "Kankipadu", city: "Kankipadu", pincode: "521151", etaMinutes: 20, lat: 16.4352, lng: 80.7686 },
  { id: "pamarru", name: "Pamarru", city: "Pamarru", pincode: "521157", etaMinutes: 20, lat: 16.3268, lng: 80.9611 },
];
