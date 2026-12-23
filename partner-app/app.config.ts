import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ExpoConfig } from "expo/config";

const DEEP_GREEN = "#064E27";

// From the Firebase console, for alerts with the app closed. Without it the app works, but no alerts come.
const FIREBASE = "./google-services.json";

const config: ExpoConfig = {
  name: "Pakkinti Basket Partner",
  slug: "pakkinti-basket-partner",
  scheme: "pakkintibasketpartner",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#0E9F4F",
  ios: {
    bundleIdentifier: "com.pakkintibasket.partner",
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.pakkintibasket.partner",
    ...(existsSync(join(__dirname, FIREBASE)) ? { googleServicesFile: FIREBASE } : {}),
    versionCode: Number(process.env.APP_BUILD_NUMBER || 1),
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"], // only Expo's developer menu uses it
    adaptiveIcon: { foregroundImage: "./assets/android-foreground.png", backgroundColor: DEEP_GREEN },
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png", name: "Pakkinti Basket Partner", shortName: "Basket Partner" },
  plugins: [
    "expo-secure-store",
    ["expo-notifications", { icon: "./assets/alert-icon.png", color: DEEP_GREEN, defaultChannel: "orders", sounds: ["./assets/sounds/new_order.wav"] }],
    [
      "expo-speech-recognition",
      {
        microphonePermission: "Pakkinti Basket Partner listens when you tap the microphone, so you can run your store by voice.",
        speechRecognitionPermission: "Pakkinti Basket Partner turns what you say into text, so you can run your store by voice.",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Pakkinti Basket Partner uses the photos you choose for your papers, your shop and your items.",
        cameraPermission: "Pakkinti Basket Partner uses the camera to take photos of your papers, your shop and your items.",
        microphonePermission: "Pakkinti Basket Partner listens when you tap the microphone, so you can run your store by voice.", // same as above: one app has one text
      },
    ],
    [
      "expo-location",
      {
        locationWhenInUsePermission: "Pakkinti Basket shows customers where you are while you carry their order, and puts your shop on the map when you ask.",
        isIosBackgroundLocationEnabled: true, // keeps going while the rider is in Google Maps
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  // The browser version is served by the Pakkinti Basket website at /partner.
  experiments: { baseUrl: process.env.KART_WEB_BUILD ? "/partner" : undefined },
};

export default config;
