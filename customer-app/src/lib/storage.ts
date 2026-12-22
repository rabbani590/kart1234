// The login token goes in the phone's Keychain / Keystore; everything else in normal app storage.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createJSONStorage } from "zustand/middleware";

const TOKEN = "kart-token";
const web = Platform.OS === "web"; // only used to try the app out in a browser

export const loadToken = async () => {
  try {
    return web ? await AsyncStorage.getItem(TOKEN) : await SecureStore.getItemAsync(TOKEN);
  } catch {
    return null; // e.g. restored from another phone's backup: log in again
  }
};
export async function saveToken(t: string | null) {
  try {
    if (web) await (t ? AsyncStorage.setItem(TOKEN, t) : AsyncStorage.removeItem(TOKEN));
    else await (t ? SecureStore.setItemAsync(TOKEN, t) : SecureStore.deleteItemAsync(TOKEN));
  } catch {
    // The login still works until the app is closed.
  }
}

export const appStorage = createJSONStorage(() => AsyncStorage);
