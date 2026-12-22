import type { ExpoConfig } from "expo/config";

const DEEP_GREEN = "#064E27";

const config: ExpoConfig = {
  name: "Kart Partner",
  slug: "kart-partner",
  scheme: "kartpartner",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#0E9F4F",
  ios: {
    bundleIdentifier: "com.kartvuyyuru.partner",
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.kartvuyyuru.partner",
    versionCode: Number(process.env.APP_BUILD_NUMBER || 1),
    adaptiveIcon: { foregroundImage: "./assets/android-foreground.png", backgroundColor: DEEP_GREEN },
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png", name: "Kart Partner", shortName: "Kart Partner" },
  plugins: [
    "expo-secure-store",
    [
      "expo-location",
      {
        locationWhenInUsePermission: "Kart shows customers where you are while you carry their order.",
        isIosBackgroundLocationEnabled: true, // keeps going while the rider is in Google Maps
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  // The browser version is served by the Kart website at /partner.
  experiments: { baseUrl: process.env.KART_WEB_BUILD ? "/partner" : undefined },
};

export default config;
