import { Pressable, Text, View } from "react-native";
import { useLang } from "../i18n";
import { c } from "../theme";
import { T } from "../ui";

export function LangButton() {
  const { lang, setLang } = useLang();
  return (
    <Pressable accessibilityRole="button" onPress={() => setLang(lang === "te" ? "en" : "te")} hitSlop={10}>
      <Text style={{ color: c.white, fontWeight: "800", fontSize: 15 }}>{lang === "te" ? "English" : "తెలుగు"}</Text>
    </Pressable>
  );
}

/** Choices that wrap onto more lines, so nothing is hidden to the side. */
export function Choice({ label, options, value, onChange }: { label: string; options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T small bold>{label}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.key)}
              style={{ borderWidth: 1.5, borderColor: on ? c.green : c.line, backgroundColor: on ? c.green : c.white, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 }}
            >
              <Text style={{ color: on ? c.white : c.ink, fontWeight: "700", fontSize: 14 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
