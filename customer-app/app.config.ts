import type { ExpoConfig } from "expo/config";

const GREEN = "#0E9F4F";

const config: ExpoConfig = {
  name: "Kart",
  slug: "kart-customer",
  scheme: "kart",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#FFFFFF",
  ios: {
    bundleIdentifier: "com.kartvuyyuru.shop",
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.kartvuyyuru.shop",
    versionCode: Number(process.env.APP_BUILD_NUMBER || 1),
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: GREEN },
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/icon.png", name: "Kart", shortName: "Kart" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    ["expo-splash-screen", { backgroundColor: GREEN, image: "./assets/splash.png", imageWidth: 140 }],
    "expo-speech-recognition",
    ["expo-image-picker", { cameraPermission: "Kart uses the camera to read a photo of your shopping list.", photosPermission: "Kart opens the photo of your shopping list that you pick.", microphonePermission: false }],
    ["expo-location", { locationWhenInUsePermission: "Kart uses your location to check that we deliver to you." }],
  ],
  // The browser version is served by the Kart website at /app.
  experiments: { baseUrl: process.env.KART_WEB_BUILD ? "/app" : undefined },
};

export default config;
