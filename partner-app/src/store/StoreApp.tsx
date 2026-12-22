import { useEffect, useRef, useState } from "react";
import { Vibration } from "react-native";
import { isMainStore, useSession } from "../session";
import { Tabs } from "../ui";
import { useLoad } from "../usePoll";
import { Customers } from "./Customers";
import { StoreHome } from "./Home";
import { More } from "./More";
import { Orders } from "./Orders";
import { ShopItems } from "./ShopItems";
import { Stock } from "./Stock";
import type { Home } from "./types";

export function StoreApp() {
  const [tab, setTab] = useState("home");
  const home = useLoad<Home>("/api/owner/home", 12_000);
  const waiting = home.data?.waiting;
  const session = useSession().session!;

  // Buzz when a new order comes in.
  const known = useRef<number | null>(null);
  useEffect(() => {
    if (!waiting) return;
    if (known.current !== null && waiting.newOrders > known.current) Vibration.vibrate([0, 500, 250, 500]);
    known.current = waiting.newOrders;
  }, [waiting]);

  return (
    <Tabs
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
  );
}
