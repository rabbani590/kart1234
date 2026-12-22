import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { MarkHouse } from "@/components/map";
import { Btn, Card, Chip, Field, goBack, Icon, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useCheckout } from "@/lib/checkout";
import { useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { areaFor, useArea, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Address, AddressLabel } from "@/lib/types";

const LABELS: [AddressLabel, string][] = [["Home", "🏠"], ["Work", "🏢"], ["Parents", "👵"], ["Other", "📍"]];

export default function AddressScreen() {
  const { id, label } = useLocalSearchParams<{ id?: string; label?: string }>();
  const forParents = label === "Parents";
  const t = useT();
  const { loggedIn, addresses, user, refresh } = useSession();
  const config = useShop((s) => s.config);
  const area = useArea();
  const old = addresses.find((a) => a.id === id);
  const [f, setF] = useState<Omit<Address, "id">>(() => old ?? {
    label: forParents ? "Parents" : "Home", name: forParents ? "" : user?.name ?? "", phone: forParents ? "" : user?.phone ?? "", line1: "", area: "", landmark: "",
    city: area?.city ?? "Vuyyuru", state: "Andhra Pradesh", pincode: area?.pincode ?? "521165", isDefault: !addresses.length && !forParents,
  });
  const servedArea = config ? areaFor(config.serviceAreas, f, null) : undefined;
  const [markedIn, setMarkedIn] = useState(servedArea?.id);
  // A mark left over from another village would send the rider the wrong way.
  const spot = markedIn === servedArea?.id ? f.spot ?? null : null;
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!loggedIn) return <NeedLogin title={t("Address")} />;

  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const errors: Record<string, string | false> = {
    line1: !f.line1.trim() && "Enter house or flat number",
    area: !f.area.trim() && "Enter street or area",
    city: !f.city.trim() && "Enter village or town",
    pincode: !/^[1-9]\d{5}$/.test(f.pincode) && "Enter a 6-digit pincode",
    name: !f.name.trim() && "Enter the receiver's name",
    phone: !/^[6-9]\d{9}$/.test(f.phone) && "Enter a 10-digit mobile number",
  };
  const err = (k: string) => (tried && errors[k] ? t(errors[k] as string) : undefined);
  const outside = !errors.pincode && config && !servedArea;

  async function save() {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    setError("");
    const r = await api<{ address: Address }>(id ? `/api/me/addresses/${id}` : "/api/me/addresses", { method: id ? "PATCH" : "POST", body: { ...f, spot, landmark: f.landmark?.trim() ?? "" } });
    if (r.ok) {
      await refresh();
      if (!id) useCheckout.getState().pickAddress(r.data.address.id); // the order goes to the address just added
      return goBack();
    }
    setBusy(false);
    setError(r.error);
  }

  async function remove() {
    setBusy(true);
    const r = await api(`/api/me/addresses/${id}`, { method: "DELETE" });
    if (r.ok) {
      await refresh();
      return goBack();
    }
    setBusy(false);
    setError(r.error);
  }

  return (
    <Page title={t(id ? "Edit address" : forParents ? "Add your parents' address" : "Add a new address")} footer={
      <>
        {error ? <Notice kind="error">{t(error)}</Notice> : null}
        <Btn title={t("Save address")} busy={busy} onPress={() => void save()} />
      </>
    }>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {LABELS.map(([l, icon]) => <Chip key={l} title={`${icon} ${t(l)}`} on={f.label === l} onPress={() => set({ label: l })} />)}
      </View>
      <Card style={{ gap: 14 }}>
        <Field label={t("House / flat / floor")} value={f.line1} maxLength={120} onChangeText={(line1) => set({ line1 })} error={err("line1")} />
        <Field label={t("Street, area or locality")} value={f.area} maxLength={120} onChangeText={(v) => set({ area: v })} error={err("area")} />
        <Field label={t("Landmark (optional)")} value={f.landmark ?? ""} maxLength={80} onChangeText={(landmark) => set({ landmark })} placeholder={t("Near the temple, school…")} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Field style={{ flex: 1.3 }} label={t("Village or town")} value={f.city} maxLength={60} onChangeText={(city) => set({ city })} error={err("city")} />
          <Field style={{ flex: 1 }} label={t("Pincode")} value={f.pincode} keyboardType="number-pad" maxLength={6} onChangeText={(v) => set({ pincode: v.replace(/\D/g, "") })} error={err("pincode")} />
        </View>
        {outside ? <Notice kind="warn">{t("We don't deliver there yet. Pakkinti Basket is in Vuyyuru, Kankipadu, Pamarru and Pamidimukkala mandals.")}</Notice> : null}
      </Card>
      <MarkHouse spot={spot} area={servedArea ?? area} onChange={(v) => { set({ spot: v }); setMarkedIn(servedArea?.id); }} />
      <Card style={{ gap: 14 }}>
        <Field label={t("Receiver's name")} value={f.name} maxLength={60} onChangeText={(name) => set({ name })} error={err("name")} />
        <Field label={t("Receiver's mobile")} value={f.phone} keyboardType="number-pad" maxLength={10} onChangeText={(v) => set({ phone: v.replace(/\D/g, "") })} error={err("phone")} />
        <Pressable onPress={() => set({ isDefault: !f.isDefault })} accessibilityRole="checkbox" accessibilityState={{ checked: !!f.isDefault }} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name={f.isDefault ? "checkbox" : "square-outline"} color={f.isDefault ? C.green : C.muted} />
          <Txt style={{ flex: 1 }}>{t("Make this my default address")}</Txt>
        </Pressable>
      </Card>
      {id && <Btn kind="danger" title={t("Delete address")} disabled={busy} onPress={() => void remove()} />}
    </Page>
  );
}
