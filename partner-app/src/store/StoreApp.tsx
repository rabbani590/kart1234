import { useEffect, useRef, useState } from "react";
import { Pressable, Text, Vibration, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAlerts } from "../alerts";
import { useNav } from "../nav";
import { isMainStore, useSession } from "../session";
import { c } from "../theme";
import { Tabs } from "../ui";
import { useLoad } from "../usePoll";
import { Customers } from "./Customers";
import { StoreHome } from "./Home";
import { More } from "./More";
import { Orders } from "./Orders";
import { ShopItems } from "./ShopItems";
import { Stock } from "./Stock";
import type { Home } from "./types";
import { Voice } from "./Voice";

export function StoreApp() {
  const [tab, setTab] = useState("home");
  const home = useLoad<Home>("/api/owner/home", 12_000);
  const waiting = home.data?.waiting;
  const session = useSession().session!;
  const nav = useNav();
  const inset = useSafeAreaInsets();
  const [changes, setChanges] = useState(0); // a change made by voice loads the open tab again
  const openVoice = () =>
    nav.open(
      <Voice
        onChange={() => {
          setChanges((n) => n + 1);
          void home.reload();
        }}
      />,
    );

  useAlerts((d) => {
    if (d.kind !== "owner_order") return;
    nav.closeAll();
    setTab("orders");
    setChanges((n) => n + 1);
    void home.reload();
  }, home.reload);

  // Buzz when a new order comes in.
  const known = useRef<number | null>(null);
  useEffect(() => {
    if (!waiting) return;
    if (known.current !== null && waiting.newOrders > known.current) Vibration.vibrate([0, 500, 250, 500]);
    known.current = waiting.newOrders;
  }, [waiting]);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        key={changes}
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "home", label: "Home", icon: "🏪", screen: <StoreHome home={home} goTo={setTab} /> },
          { key: "orders", label: "Orders", icon: "🧾", badge: waiting?.newOrders, screen: <Orders onChange={home.reload} /> },
          session.kind ? { key: "stock", label: "Items", icon: session.kind === "restaurant" ? "🍽️" : "📦", screen: <ShopItems /> } : { key: "stock", label: "Stock", icon: "📦", screen: <Stock /> },
          { key: "customers", label: "Customers", icon: "👥", screen: <Customers /> },
          { key: "more", label: "More", icon: "☰", badge: waiting ? waiting.refundRequests + (isMainStore(session) ? waiting.khataRequests : 0) : 0, screen: <More home={home} /> },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voice commands"
        onPress={openVoice}
        style={({ pressed }) => ({
          position: "absolute", right: 16, bottom: inset.bottom + 74, width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center",
          backgroundColor: c.greenDark, borderWidth: 3, borderColor: c.white, opacity: pressed ? 0.7 : 1, elevation: 6, boxShadow: "0px 3px 8px rgba(6, 30, 16, 0.3)",
        })}
      >
        <Text style={{ fontSize: 26 }}>🎤</Text>
      </Pressable>
    </View>
  );
}
