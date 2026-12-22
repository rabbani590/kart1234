// The live map on the delivery screen: the site's /live-map page in a web view.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { serverBase } from "../api";
import { openUrl } from "../format";
import { useLang, useT } from "../i18n";
import { c } from "../theme";
import { Button, T } from "../ui";
import { isListening, MAP_HEIGHT, mapPath, useMapMessage } from "./map-page";
import type { RiderOrder } from "./types";

export function DeliveryMap({ o }: { o: RiderOrder }) {
  const t = useT();
  const { lang } = useLang();
  const message = useMapMessage(o);
  const view = useRef<WebView<object>>(null);
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false); // the page itself didn't open; it handles a missing map by itself
  const base = serverBase();

  useEffect(() => {
    if (listening) view.current?.postMessage(message);
  }, [listening, message]);

  const fail = () => {
    setListening(false);
    setFailed(true);
  };
  const outside = (url: string) => void (url.startsWith("https://") && openUrl(url)); // the map's credit links
  return (
    <View style={{ height: MAP_HEIGHT, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: c.line, backgroundColor: c.white }}>
      {failed ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
          <T muted>{t("The map didn't load.")}</T>
          <Button kind="plain" label={t("Try again")} onPress={() => setFailed(false)} />
        </View>
      ) : (
        <WebView<object>
          ref={view}
          source={{ uri: base + mapPath(lang) }}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          overScrollMode="never"
          onLoadStart={() => setListening(false)}
          onMessage={(e) => isListening(e.nativeEvent.data) && setListening(true)}
          onError={fail}
          onHttpError={(e) => e.nativeEvent.url.includes("/live-map") && fail()}
          onContentProcessDidTerminate={fail}
          onRenderProcessGone={fail}
          onOpenWindow={(e) => outside(e.nativeEvent.targetUrl)}
          onShouldStartLoadWithRequest={({ url }) => {
            if (url.startsWith(`${base}/live-map`) || url.startsWith("about:")) return true;
            outside(url);
            return false;
          }}
        />
      )}
    </View>
  );
}
