// "Continue with Google". It opens in the phone's own browser, because Google refuses to work inside an app's
// web view, and comes back to the /google screen (pakkintibasket://google, or /app/google in a browser).
// The server side is src/server/google.ts of the website.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { api, siteUrl, type ApiResult } from "./api";
import type { User } from "./types";

const KEY = "kart-google";
type Saved = { verifier: string; next: string };

/** A login that is proven but not linked to a phone number yet. */
export type Join = { joinToken: string; email: string };
/** passwordToken: lets the customer create or replace a password right after a login with a code. */
export type LoggedIn = { user: User; token: string; hasPassword?: boolean; passwordToken?: string };
export type IdentityAnswer = ({ needPhone: false } & LoggedIn) | ({ needPhone: true } & Join);

const urlSafe = (base64: string) => base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Answers the address to go on with, when the phone gives it here instead of opening the /google screen. */
export async function openGoogle(next: string): Promise<string | null> {
  const verifier = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const challenge = urlSafe(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  await AsyncStorage.setItem(KEY, JSON.stringify({ verifier, next } satisfies Saved));
  const start = `${siteUrl()}/api/auth/google/start?challenge=${challenge}&to=`;
  if (Platform.OS === "web") {
    window.location.assign(`${start}webapp`);
    return null;
  }
  const r = await WebBrowser.openAuthSessionAsync(`${start}app`, "pakkintibasket://google");
  return r.type === "success" ? r.url : null;
}

/** What was kept when leaving for Google. Works once. */
export async function takeSaved(): Promise<Saved | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? "null") as Saved | null;
    await AsyncStorage.removeItem(KEY);
    return saved;
  } catch {
    return null;
  }
}

export const finishGoogle = (code: string, state: string, verifier: string): Promise<ApiResult<IdentityAnswer>> => api("/api/auth/google", { body: { code, state, verifier } });
