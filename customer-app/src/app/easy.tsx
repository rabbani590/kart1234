import { router, type Href } from "expo-router";
import { View } from "react-native";
import { Hero } from "@/components/local";
import { Card, Emoji, Page, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";

const FEATURES: { to: Href; icon: string; title: string; text: string }[] = [
  { to: "/regular", icon: "🗒️", title: "My regular list", text: "Save your monthly groceries once. Next month, add them all in one tap." },
  { to: "/daily", icon: "🥛", title: "Daily deliveries", text: "Milk and eggs every morning, or a tiffin every day. Pay each day at the door." },
  { to: "/ration", icon: "🧺", title: "Monthly ration", text: "A month's groceries for 2, 4 or 6 people, within your budget." },
  { to: "/running-low", icon: "⏰", title: "Running low?", text: "We tell you before the things you buy regularly finish at home." },
  { to: "/again", icon: "🔁", title: "Same as last week?", text: "On the home screen: your last order again, in one tap." },
  { to: "/pictures", icon: "🖼️", title: "Shop by pictures", text: "Big pictures, few words. Tap a picture to hear its name and price." },
  { to: "/kids", icon: "🎒", title: "Kids corner", text: "Snack boxes and school things in big pictures. Choose together with your child." },
  { to: "/for-parents", icon: "👵", title: "Order for your parents", text: "Order from another city. We deliver to their house and call them first." },
  { to: "/voice", icon: "🎙️", title: "Order by voice", text: "Say what you need in Telugu or English." },
  { to: "/scan-list", icon: "📷", title: "Snap your shopping list", text: "Photo of a handwritten list, in English or Telugu" },
  { to: "/help", icon: "📞", title: "Call the store", text: "Talk to a real person at our Vuyyuru shop." },
];

/** Every "easy to use" feature in one place, with big tiles. */
export default function Easy() {
  const t = useT();
  return (
    <Page title={t("Easy shopping help")}>
      <Hero icon="🌟" title={t("Shopping made easy")} text={t("Simple ways to shop for elders and first-time phone shoppers.")} tint={[C.mint2, "#F7FEE7"]} />
      {FEATURES.map((x) => (
        <Card key={x.title} onPress={() => router.push(x.to)} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" }}><Emoji size={34}>{x.icon}</Emoji></View>
          <View style={{ flex: 1 }}><Txt size={17} bold>{t(x.title)}</Txt><Txt color={C.muted}>{t(x.text)}</Txt></View>
        </Card>
      ))}
    </Page>
  );
}
