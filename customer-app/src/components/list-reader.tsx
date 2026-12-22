// Reads the words in a photo of a list. The reader (Tesseract, the same as on the website) needs a
// browser, so it runs in a hidden web view. The photo stays on the phone.
import { useRef } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { LIST_READER } from "@/lib/list-reader";
import type { ReaderMessage, ReaderProps } from "./list-reader.types";

export function ListReader({ job, onMessage }: ReaderProps) {
  const view = useRef<WebView<object>>(null);
  return (
    <View style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView<object>
        ref={view}
        source={{ html: LIST_READER, baseUrl: "https://list-reader.kart.local/" }} // a fixed address lets it keep the downloaded language files
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        onError={() => onMessage({ failed: "web view" })}
        onContentProcessDidTerminate={() => onMessage({ failed: "stopped" })}
        onRenderProcessGone={() => onMessage({ failed: "stopped" })}
        onMessage={(e) => {
          const m = JSON.parse(e.nativeEvent.data) as ReaderMessage;
          if (m.ready) view.current?.injectJavaScript(`readKartList(${JSON.stringify(job.photo)}, ${JSON.stringify(job.langs)}); true;`);
          else onMessage(m);
        }}
      />
    </View>
  );
}
