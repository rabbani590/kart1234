// What the iOS and Android apps ask for when they open: must the user update, is there
// maintenance, and the store's rules (so fees, hours and limits are never fixed in the app).
import { serviceAreas } from "@/lib/data/serviceability";
import { COD_LIMIT, PAYMENT_TABS } from "@/lib/checkout/payments";
import { DELIVERY_FEE, FREE_DELIVERY_ABOVE, PLATFORM_FEE, PLATFORM_FEE_PAID_BY } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";
import { storeState } from "@/lib/store-rules";
import { ApiError } from "./http";
import { OTP_LENGTH, OTP_TTL_SECONDS, RESEND_SECONDS } from "./otp";
import { payMode } from "./payments-mode";
import { publicBoxes } from "./boxes";
import { publicPromotions } from "./promotions";
import { loginOptions } from "./login-options";
import { getSettings } from "./settings";

const VERSION = /^\d+(\.\d+){0,3}$/;

/** Negative when a is older than b. "1.10.0" is newer than "1.9.2". */
export function compareVersions(a: string, b: string) {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

const env = (name: string) => process.env[name]?.trim() || null;
const envVersion = (name: string) => {
  const v = env(name);
  if (v && !VERSION.test(v)) {
    console.warn(`[pakkinti-basket] ${name} should look like 1.2.0; ignoring "${v}".`);
    return null;
  }
  return v;
};

export async function appConfig(platform: string | null, version: string | null) {
  if (platform !== "ios" && platform !== "android") throw new ApiError(400, "bad_field", "platform must be ios or android.");
  if (version && !VERSION.test(version)) throw new ApiError(400, "bad_field", "version must look like 1.2.0.");
  const P = platform.toUpperCase();
  const minVersion = envVersion(`APP_${P}_MIN_VERSION`);
  const latestVersion = envVersion(`APP_${P}_LATEST_VERSION`);
  const older = (than: string | null) => !!version && !!than && compareVersions(version, than) < 0;
  const maintenance = env("APP_MAINTENANCE_MESSAGE");
  const settings = await getSettings();
  const required = older(minVersion);

  return {
    update: { required, available: required || older(latestVersion), minVersion, latestVersion, storeUrl: env(`APP_${P}_STORE_URL`) },
    maintenance: { on: !!maintenance, message: maintenance },
    store: { ...storeState(settings, Date.now()), phone: settings.storePhone, whatsapp: settings.whatsapp },
    delivery: { fee: DELIVERY_FEE, freeAbove: FREE_DELIVERY_ABOVE, handlingFee: 0, platformFee: PLATFORM_FEE_PAID_BY === "customer" ? PLATFORM_FEE : 0 },
    payments: {
      methods: [
        { kind: "kart_wallet", label: "Pakkinti Wallet", hint: "Pay from your Pakkinti Basket balance" },
        ...PAYMENT_TABS.filter((p) => p.kind === "cod" || p.kind === "khata" || (p.kind !== "online" && payMode() === "demo")).map(({ kind, label, hint }) => ({ kind, label, hint })),
      ],
      codLimit: COD_LIMIT,
      // Real online payment: POST /api/payments. Not in `methods`, because older apps would place unpaid orders with it.
      online: payMode() === "gateway",
    },
    login: { otpLength: OTP_LENGTH, otpExpiresIn: OTP_TTL_SECONDS, resendIn: RESEND_SECONDS, ...loginOptions() },
    serviceAreas: serviceAreas.map(({ id, name, city, pincode, etaMinutes, lat, lng, villages }) => ({
      id,
      name,
      city,
      pincode,
      etaMinutes,
      lat, // the middle of the area, where the map opens to mark a house
      lng,
      villages: villages.map(([en]) => en),
      paused: !!settings.zones[id]?.paused,
    })),
    promotions: await publicPromotions(),
    boxes: await publicBoxes(),
    currency: "INR",
    languages: ["en", "te"],
    links: { privacy: `${SITE_URL}/privacy`, terms: `${SITE_URL}/terms`, refunds: `${SITE_URL}/refunds`, help: `${SITE_URL}/help` },
  };
}
