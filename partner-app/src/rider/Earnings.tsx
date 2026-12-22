import { View } from "react-native";
import { dateTime, dayName, rupee } from "../format";
import { useT } from "../i18n";
import { c } from "../theme";
import { Card, Empty, ErrorText, Heading, Line, Loading, Note, Page, Row, Stat, Stats, T } from "../ui";
import { useLoad } from "../usePoll";
import type { Earnings, RiderOrder } from "./types";

export function RiderEarnings() {
  const t = useT();
  const money = useLoad<Earnings>("/api/rider/earnings", 60_000);
  const past = useLoad<{ orders: RiderOrder[] }>("/api/rider/history?limit=30", 60_000);
  const e = money.data;
  const trips = (n: number) => t(n === 1 ? "1 trip" : "{n} trips", { n });
  return (
    <Page title={t("Earnings")} onRefresh={async () => void (await Promise.all([money.reload(), past.reload()]))}>
      <ErrorText text={money.error} />
      {!e ? (
        !money.error && <Loading />
      ) : (
        <>
          <Card style={{ backgroundColor: c.greenDeep, borderColor: c.greenDeep }}>
            <T color={c.lime} bold>{t("Today")}</T>
            <T color={c.white} bold size={36}>{rupee(e.today.total)}</T>
            <T color={c.white}>{trips(e.today.deliveries)} · {e.today.km} km · {t("tips {amount}", { amount: rupee(e.today.tips) })}</T>
          </Card>
          <Note>
            {t("Pay: {base} per trip up to {km} km, then {more} for each extra km. Tips are yours.", { base: rupee(e.rates.base), km: e.rates.baseKm, more: rupee(e.rates.perKm) })}
          </Note>
          {e.cashInHand > 0 && (
            <Card style={{ backgroundColor: c.warnBg, borderColor: c.warnBg }}>
              <Line bold k={t("Store cash with you")} v={rupee(e.cashInHand)} color={c.warn} />
              <T small muted>{t("Hand this over at the store.")}</T>
            </Card>
          )}
          <Heading>{t("Last 7 days")}</Heading>
          <Card>
            <Stats>
              <Stat k={t("Total")} v={rupee(e.week.total)} color={c.greenDark} />
              <Stat k={t("Trips")} v={String(e.week.deliveries)} />
            </Stats>
            {e.days.map((d) => <Line key={d.date} k={`${dayName(d.date)} · ${trips(d.deliveries)}`} v={rupee(d.total)} />)}
          </Card>
        </>
      )}
      <Heading>{t("Finished deliveries")}</Heading>
      {past.data?.orders.length === 0 && <Empty icon="📦" text={t("Your deliveries will show here.")} />}
      {past.data?.orders.map((o) => (
        <Card key={o.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <T bold>{o.area?.name ?? `#${o.id}`}</T>
              <T small muted>#{o.id} · {o.deliveredAt ? dateTime(o.deliveredAt) : ""} · {o.km} km</T>
            </View>
            <T bold color={c.greenDark}>{rupee(o.payout + o.tip)}</T>
          </Row>
        </Card>
      ))}
    </Page>
  );
}
