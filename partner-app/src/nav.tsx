// A small stack of screens over the tabs, with the phone's back button working.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BackHandler, Platform, View } from "react-native";

type Nav = { open: (screen: ReactNode) => void; back: () => void; /** Closes every screen over the tabs (phone only). */ closeAll: () => void };
const NavContext = createContext<Nav | null>(null);
export const useNav = () => useContext(NavContext)!;

const web = Platform.OS === "web";

export function Stack({ children }: { children: ReactNode }) {
  const [screens, setScreens] = useState<ReactNode[]>([]);
  const depth = useRef(0);

  const pop = useCallback(() => {
    depth.current = Math.max(0, depth.current - 1);
    setScreens((s) => s.slice(0, -1));
  }, []);

  useEffect(() => {
    if (web) {
      window.addEventListener("popstate", pop);
      return () => window.removeEventListener("popstate", pop);
    }
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!depth.current) return false; // the first screen: leave the app
      pop();
      return true;
    });
    return () => sub.remove();
  }, [pop]);

  const nav = useMemo<Nav>(
    () => ({
      open: (screen) => {
        depth.current++;
        if (web) window.history.pushState(null, "");
        setScreens((s) => [...s, screen]);
      },
      back: () => (web ? window.history.back() : pop()),
      closeAll: () => {
        if (web) return;
        depth.current = 0;
        setScreens([]);
      },
    }),
    [pop],
  );

  // Screens underneath stay mounted, so lists keep their place.
  return (
    <NavContext.Provider value={nav}>
      <View style={{ flex: 1, display: screens.length ? "none" : "flex" }}>{children}</View>
      {screens.map((s, i) => (
        <View key={i} style={{ flex: 1, display: i === screens.length - 1 ? "flex" : "none" }}>
          {s}
        </View>
      ))}
    </NavContext.Provider>
  );
}
