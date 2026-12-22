import { View } from "react-native";
import { rupee } from "../format";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, ErrorText, Heading, Loading, OnOff, Page, Row, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import type { Settings, StoreNow } from "./types";

type Area = { id: string; name: string; city: string };
const hourName = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;

export function Hours({ onChange }: { onChange: () => Promise<void> }) {
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<{ settings: Settings; store: StoreNow }>("/api/owner/settings");
  const areas = useLoad<{ serviceAreas: Area[] }>("/api/app/config?platform=android&version=1.0.0").data?.serviceAreas;
  const { error, run } = useAction();
  if (!data) return <Page title="Hours and areas" back>{loadError ? <ErrorText text={loadError} /> : <Loading />}</Page>;
  const s = data.settings;
  const save = async (change: object) => {
    await run(() => call("PATCH", "/api/owner/settings", change));
    await Promise.all([reload(), onChange()]);
  };
  return (
    <Page title="Hours and areas" back onRefresh={reload}>
      <ErrorText text={error || loadError} />
      <Card>
        <Hour label="Opens at" value={s.openHour} onChange={(openHour) => save({ openHour })} />
        <Hour label="Closes at" value={s.closeHour} onChange={(closeHour) => save({ closeHour })} />
        {s.openHour === s.closeHour && <T small muted>The same hour for both means open all day.</T>}
      </Card>
      <Card>
        <Toggle title={`Extra fee: ${rupee(s.surgeFee)}`} about={`Added to every order for "${s.surgeReason || "high demand"}". Use it in rain or a rush.`} on={s.surgeOn} onChange={(surgeOn) => save({ surgeOn })} />
      </Card>
      <Heading>Delivery areas</Heading>
      <T small muted>Switch an area off when riders can't reach it.</T>
      <Card>
        {areas?.map((a) => (
          <Toggle key={a.id} title={a.name} about={a.city} on={!s.zones[a.id]?.paused} onChange={(on) => save({ zones: { [a.id]: { paused: !on } } })} />
        ))}
      </Card>
    </Page>
  );
}

export function Hour({ label, value, onChange }: { label: string; value: number; onChange: (h: number) => Promise<void> }) {
  return (
    <Row style={{ justifyContent: "space-between" }}>
      <T bold style={{ flex: 1 }}>{label}</T>
      <Button kind="plain" label="−" onPress={() => onChange((value + 23) % 24)} />
      <T bold center style={{ minWidth: 64 }}>{hourName(value)}</T>
      <Button kind="plain" label="+" onPress={() => onChange((value + 1) % 24)} />
    </Row>
  );
}

function Toggle({ title, about, on, onChange }: { title: string; about: string; on: boolean; onChange: (on: boolean) => Promise<void> }) {
  return (
    <Row style={{ justifyContent: "space-between", paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <T bold>{title}</T>
        <T small muted>{about}</T>
      </View>
      <OnOff label={title} value={on} onChange={onChange} />
    </Row>
  );
}
