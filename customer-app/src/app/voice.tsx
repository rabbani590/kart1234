import { useState } from "react";
import { Pressable, View } from "react-native";
import { AddListButton, ListRows, TypeList, useList } from "@/components/list";
import { Card, Chip, Icon, Notice, Page, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { canListen, say, useListen, type SpeechLang } from "@/lib/speech";
import { C } from "@/lib/theme";
import { readSpoken } from "@/lib/website";

const EXAMPLES: Record<SpeechLang, string[]> = {
  "te-IN": ["ఒక కిలో టమాటా", "రెండు లీటర్ల పాలు", "అర కిలో పచ్చిమిర్చి", "ఒక డజను గుడ్లు", "కందిపప్పు ఒక కిలో"],
  "en-IN": ["1 kg tomato", "2 litre milk", "half kg onion", "12 eggs", "1 kg toor dal"],
};

/** Order by speaking, for elders and anyone who doesn't like typing. */
export default function Voice() {
  const t = useT();
  const appLang = useLang((s) => s.lang);
  const [lang, setLang] = useState<SpeechLang>(appLang === "te" ? "te-IN" : "en-IN");
  const [can] = useState(canListen);
  const list = useList();
  const mic = useListen(lang, understand);

  function understand(text: string) {
    const lines = readSpoken(text);
    mic.setHeard(text);
    if (!lines.length) return mic.setError("Sorry, I didn't catch an item. Try again, slowly, one or two items at a time.");
    mic.setError("");
    list.add(lines);
    const n = lines.filter((l) => l.pick).length;
    if (n) void say(lang === "te-IN" ? `${n} వస్తువులు లిస్ట్‌లో చేర్చాను` : `Got ${n} item${n > 1 ? "s" : ""}`, lang);
  }

  return (
    <Page title={t("Order by voice")} footer={list.count ? <AddListButton list={list} /> : undefined}>
      <View style={{ backgroundColor: C.greenDark, borderRadius: 22, padding: 18, gap: 14, alignItems: "center" }}>
        <Txt color={C.white} center>{t("Tap the mic and say what you need, like “ఒక కిలో టమాటా”. No typing needed.")}</Txt>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 999, padding: 4 }}>
          {(["te-IN", "en-IN"] as const).map((l) => (
            <Pressable key={l} disabled={mic.listening} onPress={() => setLang(l)} accessibilityRole="radio" accessibilityState={{ selected: l === lang }}
              style={{ backgroundColor: l === lang ? C.white : undefined, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 8 }}>
              <Txt size={16} bold color={l === lang ? C.greenDeep : C.white}>{l === "te-IN" ? "తెలుగు" : "English"}</Txt>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => void mic.toggle()} disabled={!can} accessibilityRole="button" accessibilityLabel={t(mic.listening ? "Stop listening" : "Tap to speak")}
          style={({ pressed }) => ({ width: 120, height: 120, borderRadius: 60, alignItems: "center", justifyContent: "center", backgroundColor: mic.listening ? "#E53935" : C.lime, borderWidth: 8, borderColor: "rgba(255,255,255,0.25)", opacity: !can ? 0.5 : pressed ? 0.8 : 1 })}>
          <Icon name={mic.listening ? "stop" : "mic"} size={52} color={mic.listening ? C.white : C.greenDeep} />
        </Pressable>
        <Txt size={17} bold color={C.white} center accessibilityLiveRegion="polite">{mic.heard ? `“${mic.heard}”` : t(mic.listening ? "Listening… speak now" : "Tap to speak")}</Txt>
        {!can && <Txt size={13} color={C.white} center>{t("This phone can't listen. Please type your order below.")}</Txt>}
      </View>
      {mic.error ? <Notice kind="warn">{t(mic.error)}</Notice> : null}
      {list.rows.length > 0 ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Txt size={18} heavy style={{ flex: 1 }}>{t("Your list")}</Txt>
            <Pressable onPress={list.clear} hitSlop={10} accessibilityRole="button"><Txt bold color={C.muted}>{t("Clear")}</Txt></Pressable>
          </View>
          <Txt size={13} color={C.muted}>{t("Speak again to add more items. Check the amounts, then add them to your cart.")}</Txt>
          <ListRows list={list} label="We heard:" />
        </>
      ) : (
        <Card>
          <Txt bold>{t("Try saying")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {EXAMPLES[lang].map((x) => <Chip key={x} title={`“${x}”`} on={false} onPress={() => understand(x)} />)}
          </View>
        </Card>
      )}
      <TypeList label={t("Type your order")} placeholder={t("Or type it: 1 kg tomato, 2 litre milk")} button={t("Add")} onSubmit={understand} />
    </Page>
  );
}
