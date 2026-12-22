// The website's map page (/live-map) inside the app: it draws the free OpenFreeMap map, so the app needs no map key.
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { WebView } from "react-native-webview";
import { siteUrl } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { MapMessage, MapPageProps } from "./map-page.types";
import { Btn, Txt } from "./ui";

export function MapPage({ data, height, pan, onMessage }: MapPageProps) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const view = useRef<WebView<object>>(null);
  const [listening, setListening] = useState(false);
  const [broken, setBroken] = useState(false);
  const [page, setPage] = useState(() => `${siteUrl()}/live-map`);
  const json = JSON.stringify(data);

  useEffect(() => {
    // json is quoted once more, so it arrives as text and can't run as code.
    if (listening) view.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent("message", { data: ${JSON.stringify(json)} })); true;`);
  }, [listening, json]);

  const fail = () => {
    setListening(false);
    setBroken(true);
  };
  return (
    <View style={{ height, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: C.line, backgroundColor: C.white }}>
      {broken ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 16 }}>
          <Txt size={13} color={C.muted}>{t("The map didn't load.")}</Txt>
          <Btn small kind="soft" title={t("Try again")} onPress={() => {
            setPage(`${siteUrl()}/live-map`);
            setBroken(false);
          }} />
        </View>
      ) : (
        <WebView<object>
          ref={view}
          source={{ uri: `${page}?lang=${lang}` }}
          originWhitelist={["https://*", "http://*"]}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          overScrollMode="never"
          nestedScrollEnabled={pan}
          setSupportMultipleWindows={false}
          accessibilityLabel={t("Map")}
          onShouldStartLoadWithRequest={({ url }) => {
            if (url.startsWith(page) || !/^https?:/.test(url)) return true;
            void Linking.openURL(url); // the map's credit links belong in the phone's browser
            return false;
          }}
          onLoadStart={() => setListening(false)}
          onError={fail}
          onHttpError={fail}
          onContentProcessDidTerminate={fail}
          onRenderProcessGone={fail}
          onMessage={(e) => {
            const m = JSON.parse(e.nativeEvent.data) as MapMessage;
            if (m.listening) setListening(true);
            else onMessage?.(m);
          }}
        />
      )}
    </View>
  );
}
