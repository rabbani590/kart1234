// A local shop's own details: hours, time to get an order ready, phone, address and licence.
import { useState } from "react";
import { View } from "react-native";
import { openUrl } from "../format";
import { whereAmI } from "../location";
import { photoSrc } from "../api";
import { PhotoBox } from "../PhotoBox";
import { useSession } from "../session";
import { Button, Card, ErrorText, Field, Heading, Loading, Note, Page, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { Hour } from "./Hours";
import type { ShopDetails } from "./types";

type Loaded = { shop?: ShopDetails };
const PREP_STEP = 5;
const CHECKED = ["licence", "legalName", "pharmacist"]; // a change here needs the admin's check again

/** Why customers can't see the shop yet, on the home screen. */
export function ShopProblems() {
  const { data } = useLoad<Loaded>("/api/owner/settings", 20_000);
  return <ProblemCard problems={data?.shop?.problems ?? []} />;
}

function ProblemCard({ problems }: { problems: string[] }) {
  if (!problems.length) return null;
  return (
    <Note tone="warn">
      {["Customers can't see your shop yet:", ...problems.map((x) => `• ${x}`)].join("\n")}
    </Note>
  );
}

export function ShopSettings({ onChange }: { onChange: () => Promise<void> }) {
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<Loaded>("/api/owner/settings");
  const { error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const shop = data?.shop;
  if (!shop) return <Page title="Shop details and hours" back>{loadError ? <ErrorText text={loadError} /> : <Loading />}</Page>;
  const save = async (change: object) => {
    setSaved(false);
    const ok = await run(() => call("PATCH", "/api/owner/settings", change));
    await Promise.all([reload(), onChange()]);
    setSaved(ok);
  };
  return (
    <Page title="Shop details and hours" back onRefresh={reload}>
      <ErrorText text={error || loadError} />
      {saved && <Note>Saved.</Note>}
      <ProblemCard problems={shop.problems} />
      <Card>
        <Hour label="Opens at" value={shop.openHour} onChange={(openHour) => save({ openHour })} />
        <Hour label="Closes at" value={shop.closeHour} onChange={(closeHour) => save({ closeHour })} />
        <T small muted>{shop.openHour === shop.closeHour ? "The same hour for both means open all day." : "Customers can order only in these hours."}</T>
      </Card>
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T bold>Time to get an order ready</T>
            <T small muted>Customers see this plus the ride.</T>
          </View>
          <Button kind="plain" label="−" disabled={shop.prepMinutes <= PREP_STEP} onPress={() => save({ prepMinutes: Math.max(PREP_STEP, shop.prepMinutes - PREP_STEP) })} />
          <T bold center style={{ minWidth: 56 }}>{shop.prepMinutes} min</T>
          <Button kind="plain" label="+" onPress={() => save({ prepMinutes: shop.prepMinutes + PREP_STEP })} />
        </Row>
      </Card>
      <Pictures shop={shop} save={save} />
      <MapPoint shop={shop} save={save} />
      <Details shop={shop} save={save} />
      <T small muted>The Pakkinti Basket admin sets the shop's name and delivery areas.</T>
    </Page>
  );
}

function Pictures({ shop, save }: { shop: ShopDetails; save: (change: object) => Promise<void> }) {
  const { call } = useSession();
  const box = (which: "logo" | "photo", title: string, hint: string, icon: string) => (
    <PhotoBox
      title={title}
      hint={hint}
      uri={photoSrc(shop[which])}
      icon={icon}
      onPick={async (p) => save({ [which]: (await call<{ photo: string }>("POST", "/api/owner/photos", { data: p.data })).photo })}
      onRemove={shop[which] ? () => save({ [which]: "" }) : undefined}
    />
  );
  return (
    <>
      {box("logo", "Shop logo", "Shown next to your shop's name.", "🏪")}
      {box("photo", "Photo of the shop", "From the front, so customers know it.", "📷")}
    </>
  );
}

function MapPoint({ shop, save }: { shop: ShopDetails; save: (change: object) => Promise<void> }) {
  const { error, run } = useAction();
  const isSet = shop.lat !== null && shop.lng !== null;
  const locate = async () => {
    let here = { lat: 0, lng: 0 };
    const found = await run(async () => {
      here = await whereAmI().catch(() => {
        throw new Error("Couldn't find where you are. Turn on location for this app and try again.");
      });
    });
    if (found) await save(here);
  };
  return (
    <Card>
      <T bold>Shop on the map</T>
      <T small muted>{isSet ? "Riders are sent to this place. If the shop moves, set it again." : "Not set yet. Press the button while you are at the shop, so riders find you."}</T>
      <ErrorText text={error} />
      <Row>
        <Button kind={isSet ? "plain" : "main"} style={{ flex: 1 }} label="📍 Use my location now" onPress={locate} />
        {isSet && <Button kind="plain" label="See on map" onPress={() => openUrl(`https://www.google.com/maps/search/?api=1&query=${shop.lat},${shop.lng}`)} />}
      </Row>
    </Card>
  );
}

function Details({ shop, save }: { shop: ShopDetails; save: (change: object) => Promise<void> }) {
  const [phone, setPhone] = useState(shop.phone);
  const [about, setAbout] = useState(shop.about);
  const [address, setAddress] = useState(shop.address);
  const [licence, setLicence] = useState(shop.licence);
  const [legalName, setLegalName] = useState(shop.legalName);
  const [gstin, setGstin] = useState(shop.gstin);
  const [pharmacist, setPharmacist] = useState(shop.pharmacist);
  const [ask, setAsk] = useState(false);
  const now = { phone: phone.trim(), about: about.trim(), address: address.trim(), licence: licence.trim(), legalName: legalName.trim(), gstin: gstin.trim(), pharmacist: pharmacist.trim() };
  const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== shop[k as keyof typeof now]));
  const recheck = shop.checked && CHECKED.some((k) => k in changed);
  return (
    <>
      <Heading>Shown to customers</Heading>
      <Field label="Shop phone" inputMode="tel" value={phone} onChangeText={setPhone} maxLength={15} />
      <Field label="Address" multiline value={address} onChangeText={setAddress} maxLength={200} />
      <Field label="About the shop (optional)" multiline value={about} onChangeText={setAbout} maxLength={300} />
      <Field label={shop.licenceName || "Licence number"} autoCapitalize="characters" autoCorrect={false} value={licence} onChangeText={setLicence} maxLength={60} />
      <Field label="Legal name of the business" value={legalName} onChangeText={setLegalName} maxLength={120} />
      <Field label="GST number (if you have one)" autoCapitalize="characters" autoCorrect={false} value={gstin} onChangeText={setGstin} maxLength={20} />
      {shop.kind === "medical" && <Field label="Pharmacist's name and registration number" value={pharmacist} onChangeText={setPharmacist} maxLength={120} />}
      <Button label="Save details" disabled={!Object.keys(changed).length} onPress={() => (recheck ? setAsk(true) : save(changed))} />
      <Sheet title="Your shop will be hidden for now" open={ask} onClose={() => setAsk(false)}>
        <T>The Pakkinti Basket admin must check these details again. Customers can't see your shop until then.</T>
        <Button
          kind="danger"
          label="Save and wait for the check"
          onPress={async () => {
            setAsk(false);
            await save(changed);
          }}
        />
        <Button kind="plain" label="Don't save" onPress={() => setAsk(false)} />
      </Sheet>
    </>
  );
}
