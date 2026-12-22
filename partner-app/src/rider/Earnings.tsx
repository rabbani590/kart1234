import { View } from "react-native";
import { dateTime, dayName, rupee } from "../format";
import { useT } from "../i18n";
import { useNav } from "../nav";
import { c } from "../theme";
import { Card, Empty, ErrorText, Heading, Line, Loading, Note, Page, Row, Stat, Stats, T } from "../ui";
import { useLoad } from "../usePoll";
import { MonthPage, Payments, Targets, useMonthName } from "./Pay";
import type { Earnings, RiderOrder } from "./types";

export function RiderEarnings() {
  const t = useT();
  const money = useLoad<Earnings>("/api/rider/earnings", 60_000);
  const past = useLoad<{ orders: RiderOrder[] }>("/api/rider/history?limit=30", 60_000);
  const e = money.data;
  const nav = useNav();
  const monthName = useMonthName();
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
            <T color={c.white}>{trips(e.today.deliveries)} · {e.today.km} km · {t("tips {amount}", { amount: rupee(e.today.tips) })}{e.today.bonus > 0 ? ` · ${t("incentives {amount}", { amount: rupee(e.today.bonus) })}` : ""}</T>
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
          {e.incentives.length > 0 && <Targets list={e.incentives} />}
          <Card label={t("Payments received")} onPress={() => nav.open(<Payments />)}>
            <Line bold k={t(e.due < 0 ? "Paid in advance" : "Store has to pay you")} v={rupee(Math.abs(e.due))} color={c.greenDark} />
            <Line k={t("Paid so far")} v={rupee(e.paid)} />
            <T small bold color={c.greenDark}>{t("See payments received")} →</T>
          </Card>
          <Heading>{t("Monthly earnings")}</Heading>
          {(e.months.some((m) => m.month === e.month.month) ? e.months : [e.month, ...e.months]).map((m) => (
            <Card key={m.month} label={monthName(m.month)} onPress={() => nav.open(<MonthPage month={m.month} />)}>
              <Row style={{ justifyContent: "space-between" }}>
                <View style={{ flex: 1 }}>
                  <T bold>{monthName(m.month)}</T>
                  <T small muted>{trips(m.deliveries)} · {m.km} km</T>
                </View>
                <T bold size={18} color={c.greenDark}>{rupee(m.total)} →</T>
              </Row>
            </Card>
          ))}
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
