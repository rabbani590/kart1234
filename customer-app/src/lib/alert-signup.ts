// Tells the server where this phone gets its alerts. Runs after login, and when the language or the choice about offers changes.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { phoneAddress } from "./alerts";
import { api, APP_VERSION, hasToken, PLATFORM } from "./api";
import { useLang } from "./i18n";

const OFFERS = "kart-offer-alerts"; // "1" once the customer said yes to offers on this phone
export const wantsOffers = async () => (await AsyncStorage.getItem(OFFERS).catch(() => null)) === "1";

export async function signUpForAlerts() {
  if (!hasToken()) return;
  const token = await phoneAddress();
  if (token && hasToken()) await api("/api/me/devices", { body: { token, platform: PLATFORM, lang: useLang.getState().lang, offers: await wantsOffers(), appVersion: APP_VERSION } });
}

export async function setOffers(yes: boolean) {
  await AsyncStorage.setItem(OFFERS, yes ? "1" : "0");
  await signUpForAlerts();
}
