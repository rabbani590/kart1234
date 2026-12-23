// How many daily deliveries come this week, so riders know which mornings to be there.
import { View } from "react-native";
import { dayName } from "../format";
import { useT } from "../i18n";
import type { ComingDay } from "../store/types";
import { Card, Empty, ErrorText, Loading, Note, Page, Pill, Row, T } from "../ui";
import { useLoad } from "../usePoll";

export function RiderComing() {
  const t = useT();
  const { data, error, reload } = useLoad<{ days: ComingDay[] }>("/api/rider/coming", 60_000);
  const days = data?.days.filter((d) => d.windows.length > 0);
  return (
    <Page title={t("Coming days")} back onRefresh={reload}>
      <ErrorText text={error} />
      <Note>{t("Milk, eggs and tiffins that customers get every day. The orders show under Orders when they are packed.")}</Note>
      {!data && !error && <Loading />}
      {days?.length === 0 && <Empty icon="🗓️" text={t("Nothing planned for the coming days.")} />}
      {days?.map((d) => (
        <Card key={d.date}>
          <T bold size={17}>{dayName(d.date)}</T>
          {d.windows.map((w) => (
            <Row key={w.window} style={{ alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <T bold>🕒 {w.window}</T>
                <T small muted>{w.areas.map((a) => `${t(a.name)} ${a.deliveries}`).join(", ")}</T>
              </View>
              <Pill text={t(w.deliveries === 1 ? "1 delivery" : "{n} deliveries", { n: w.deliveries })} />
            </Row>
          ))}
        </Card>
      ))}
    </Page>
  );
}
