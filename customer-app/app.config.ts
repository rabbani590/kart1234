import type { ExpoConfig } from "expo/config";

const GREEN = "#0E9F4F";

const config: ExpoConfig = {
  name: "Pakkinti Basket",
  slug: "pakkinti-basket",
  scheme: "pakkintibasket",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#FFFFFF",
  ios: {
    bundleIdentifier: "com.pakkintibasket.shop",
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.pakkintibasket.shop",
    versionCode: Number(process.env.APP_BUILD_NUMBER || 1),
    blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"], // only Expo's developer menu uses it
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: GREEN },
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/icon.png", name: "Pakkinti Basket", shortName: "Pakkinti Basket" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    ["expo-splash-screen", { backgroundColor: GREEN, image: "./assets/splash.png", imageWidth: 140 }],
    "expo-speech-recognition",
    ["expo-image-picker", { cameraPermission: "Pakkinti Basket uses the camera for photos of your shopping list, or of a problem with an order.", photosPermission: "Pakkinti Basket opens the photos you pick: of your shopping list, or of a problem with an order." }], // microphonePermission: false here would also take the microphone from ordering by voice
    ["expo-location", { locationWhenInUsePermission: "Pakkinti Basket uses your location to check that we deliver to you and to mark your house on the map." }],
  ],
  // The browser version is served by the Pakkinti Basket website at /app.
  experiments: { baseUrl: process.env.KART_WEB_BUILD ? "/app" : undefined },
};

export default config;
