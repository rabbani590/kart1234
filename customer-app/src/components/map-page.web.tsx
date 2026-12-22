// The browser version of map-page.tsx: the same page in a frame.
import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { MapMessage, MapPageProps } from "./map-page.types";

export function MapPage({ data, height, onMessage }: MapPageProps) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const frame = useRef<HTMLIFrameElement>(null);
  const tell = useRef(onMessage);
  tell.current = onMessage;
  const [listening, setListening] = useState(0); // counts, because a new language loads the page again
  const json = JSON.stringify(data);

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== window.location.origin || typeof e.data !== "string") return;
      const m = JSON.parse(e.data) as MapMessage;
      if (m.listening) setListening((n) => n + 1);
      else tell.current?.(m);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  useEffect(() => {
    if (listening) frame.current?.contentWindow?.postMessage(json, window.location.origin);
  }, [listening, json]);

  return <iframe ref={frame} title={t("Map")} src={`/live-map?lang=${lang}`} style={{ width: "100%", height, boxSizing: "border-box", border: `1px solid ${C.line}`, borderRadius: 16 }} />;
}
