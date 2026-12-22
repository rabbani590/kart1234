// Loads something now, again every few seconds while the app is open, and on demand.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useSession } from "./session";

export function useLoad<T>(path: string, everyMs?: number) {
  const { call } = useSession();
  const [state, setState] = useState<{ path: string; data?: T; error: string }>({ path, error: "" });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const n = ++latest.current;
    try {
      const data = await call<T>("GET", path);
      if (n === latest.current) setState({ path, data, error: "" }); // a slow older answer must not replace a newer one
    } catch (e) {
      if (n === latest.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: (e as Error).message }));
    }
  }, [call, path]);

  useEffect(() => {
    void reload();
    const timer = everyMs ? setInterval(() => AppState.currentState !== "background" && void reload(), everyMs) : undefined;
    const sub = AppState.addEventListener("change", (s) => s === "active" && void reload());
    return () => {
      latest.current++;
      clearInterval(timer);
      sub.remove();
    };
  }, [reload, everyMs]);

  return { data: state.path === path ? state.data : undefined, error: state.error, reload };
}
