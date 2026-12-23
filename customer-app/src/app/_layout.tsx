import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, Linking, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AlertsRunner } from "@/components/alerts";
import { PaySheet } from "@/components/pay-sheet";
import { NewCartSheet } from "@/components/shops";
import { Btn, Empty } from "@/components/ui";
import { refreshCartShop } from "@/lib/cart";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const ready = useSession((s) => s.ready);
  const loggedIn = useSession((s) => s.loggedIn);
  const config = useShop((s) => s.config);

  useEffect(() => {
    void useSession.getState().start();
    // Load once the area saved on this phone is known; again whenever the app comes back.
    const load = () => {
      void useShop.getState().load();
      void refreshCartShop(useShop.getState().areaId ?? undefined);
    };
    const off = useShop.persist.hasHydrated() ? (load(), undefined) : useShop.persist.onFinishHydration(load);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      load();
      void useSession.getState().refreshUnread();
    });
    return () => {
      off?.();
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {config?.update.required ? <MustUpdate url={config.update.storeUrl} /> : config?.maintenance.on ? <Maintenance text={config.maintenance.message} /> : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.white } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="login" options={{ presentation: "modal" }} />
          <Stack.Screen name="location" options={{ presentation: "modal" }} />
        </Stack>
      )}
      <NewCartSheet />
      <AlertsRunner />
      {ready && loggedIn && <PaySheet />}
    </SafeAreaProvider>
  );
}

function MustUpdate({ url }: { url: string | null }) {
  const t = useT();
  return (
    <View style={{ flex: 1, justifyContent: "center", backgroundColor: C.white }}>
      <Empty icon="⬆️" title={t("Please update Pakkinti Basket")} text={t("This version no longer works. Update the app to keep shopping.")}
        action={url ? t("Update now") : undefined} onAction={() => void Linking.openURL(url!)} />
    </View>
  );
}

function Maintenance({ text }: { text: string | null }) {
  const t = useT();
  return (
    <View style={{ flex: 1, justifyContent: "center", backgroundColor: C.white, padding: 24 }}>
      <Empty icon="🛠️" title={t("We'll be back soon")} text={text ? t(text) : undefined} />
      <Btn title={t("Try again")} onPress={() => void useShop.getState().loadConfig()} />
    </View>
  );
}
