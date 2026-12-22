import * as Location from "expo-location";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Btn, Emoji, Field, goBack, Icon, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { translate } from "@/lib/i18n";

export default function LocationScreen() {
  const t = useT();
  const { config, areaId, setArea, loadConfig } = useShop();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const areas = config?.serviceAreas ?? [];
  const s = q.trim().toLowerCase();
  const hit = (name: string) => name.toLowerCase().includes(s) || translate("te", name).includes(s);

  function choose(id: string) {
    setArea(id);
    goBack();
  }

  async function locate() {
    setBusy(true);
    setError("");
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setError("Location is turned off for Pakkinti Basket. Pick your village from the list.");
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const r = await api<{ serviceable: boolean; area?: { id: string } }>(`/api/serviceability?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
      if (!r.ok) return setError(r.error);
      if (!r.data.serviceable || !r.data.area) return setError("Sorry, we don't deliver to where you are now. You can still pick another village.");
      choose(r.data.area.id);
    } catch {
      setError("Couldn't find your location. Pick your village from the list.");
    } finally {
      setBusy(false);
    }
  }

  const rows = areas.map((a) => {
    const whole = !s || hit(a.name) || hit(a.city) || a.pincode.startsWith(s);
    return { a, villages: whole ? a.villages : a.villages.filter(hit), show: whole || a.villages.some(hit) };
  }).filter((x) => x.show);

  return (
    <Page title={t("Where should we deliver?")}>
      <Btn kind="soft" icon="locate" title={t("Use my current location")} busy={busy} onPress={() => void locate()} />
      {error ? <Notice kind="warn">{t(error)}</Notice> : null}
      <Field label={t("Village, area or pincode")} value={q} onChangeText={setQ} placeholder={t("Vuyyuru, Kankipadu, 521165…")} autoCorrect={false} />
      {!areas.length && <Btn kind="plain" title={t("Try again")} onPress={() => void loadConfig()} />}
      {rows.map(({ a, villages }) => (
        <Pressable key={a.id} onPress={() => choose(a.id)} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: C.white, borderRadius: 14, borderWidth: 1.5, borderColor: a.id === areaId ? C.green : C.line, padding: 12, opacity: pressed ? 0.8 : 1 })}>
          <Emoji size={26}>📍</Emoji>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={15} bold>{t(a.name)} <Txt size={13} color={C.muted}>{a.pincode}</Txt></Txt>
            {villages.length > 0 && <Txt size={12} color={C.muted} numberOfLines={2}>{villages.map((v) => t(v)).join(", ")}</Txt>}
            <Txt size={12} bold color={a.paused ? C.amber : C.greenDark}>{a.paused ? t("Paused right now") : t("About {n} minutes", { n: a.etaMinutes })}</Txt>
          </View>
          {a.id === areaId && <Icon name="checkmark-circle" color={C.green} />}
        </Pressable>
      ))}
      {areas.length > 0 && !rows.length && <Notice kind="warn">{t("We don't deliver there yet. Pakkinti Basket is in Vuyyuru, Kankipadu, Pamarru and Pamidimukkala mandals.")}</Notice>}
    </Page>
  );
}
