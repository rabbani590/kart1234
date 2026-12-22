// Sample riders. Every new order shows one of them until a real rider accepts it, and
// their logins (PIN 1234) work while the store still uses the demo admin login.
import type { Rider } from "@/lib/orders";

export const DEMO_PIN = "1234";
export const DEMO_RIDERS: { id: string; card: Rider }[] = [
  { id: "RD01", card: { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" } },
  { id: "RD02", card: { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" } },
  { id: "RD03", card: { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" } },
];

/** Demo rider logins are public on GitHub, so they stop once the real admin password is set. */
export const demoRidersAllowed = () => !process.env.ADMIN_PASSWORD;
