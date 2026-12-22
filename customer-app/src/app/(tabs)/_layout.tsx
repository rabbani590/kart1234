import { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Icon, Txt, type IconName } from "@/components/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

const TABS: { name: string; title: string; icon: IconName; on: IconName }[] = [
  { name: "index", title: "Home", icon: "home-outline", on: "home" },
  { name: "categories", title: "Categories", icon: "grid-outline", on: "grid" },
  { name: "assistant", title: "Pakkinti AI", icon: "sparkles-outline", on: "sparkles" },
  { name: "again", title: "Order again", icon: "repeat-outline", on: "repeat" },
  { name: "account", title: "Account", icon: "person-outline", on: "person" },
];

export default function TabLayout() {
  const t = useT();
  const bottom = useSafeAreaInsets().bottom;
  const options = (tab: (typeof TABS)[number]): ComponentProps<typeof Tabs.Screen>["options"] => ({
    title: t(tab.title),
    tabBarIcon: ({ focused }) => <Icon name={focused ? tab.on : tab.icon} size={23} color={focused ? C.green : C.muted} />,
    tabBarLabel: ({ focused }) => <Txt size={10.5} bold color={focused ? C.green : C.muted} numberOfLines={1} maxFontSizeMultiplier={1.1}>{t(tab.title)}</Txt>,
  });
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: C.white, borderTopColor: C.line, height: 62 + bottom, paddingTop: 5 }, tabBarItemStyle: { paddingHorizontal: 0 }, sceneStyle: { backgroundColor: C.white } }}>
      {TABS.map((tab) => <Tabs.Screen key={tab.name} name={tab.name} options={options(tab)} />)}
    </Tabs>
  );
}
