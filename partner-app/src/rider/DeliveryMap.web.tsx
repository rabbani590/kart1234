// Browser version of DeliveryMap.tsx: the same page in a frame. Its credit links open a new tab.
import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "../i18n";
import { c } from "../theme";
import { isListening, MAP_HEIGHT, mapPath, useMapMessage } from "./map-page";
import type { RiderOrder } from "./types";

export function DeliveryMap({ o }: { o: RiderOrder }) {
  const t = useT();
  const { lang } = useLang();
  const message = useMapMessage(o);
  const frame = useRef<HTMLIFrameElement>(null);
  const [listening, setListening] = useState(0); // counts, because the page says it again after a reload

  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && isListening(e.data)) setListening((n) => n + 1);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);
  useEffect(() => {
    if (listening) frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, [listening, message]);

  return <iframe ref={frame} title={t("Map")} src={mapPath(lang)} style={{ height: MAP_HEIGHT, width: "100%", boxSizing: "border-box", border: `1px solid ${c.line}`, borderRadius: 16, backgroundColor: c.white }} />;
}
