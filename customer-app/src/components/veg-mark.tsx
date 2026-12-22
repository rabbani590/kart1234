import { View } from "react-native";
import { useT } from "@/lib/i18n";

/** The green (veg) or red (non-veg) mark used on food in India. */
export function VegMark({ veg }: { veg: boolean }) {
  const t = useT();
  const color = veg ? "#0A8A3E" : "#B3261E";
  return (
    <View accessible accessibilityLabel={t(veg ? "Veg" : "Non-veg")} style={{ width: 15, height: 15, borderWidth: 1.5, borderRadius: 3, borderColor: color, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}
