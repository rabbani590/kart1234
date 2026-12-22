// A rider's incentives, one month day by day, and the payments the store recorded.
import { useCallback } from "react";
import { View } from "react-native";
import { dateTime, dayName, rupee } from "../format";
import { useLang, useT } from "../i18n";
import { c } from "../theme";
import { Card, Empty, ErrorText, Heading, Line, Loading, Page, Row, Stat, Stats, T } from "../ui";
import { useLoad } from "../usePoll";
import type { Incentive, Month, Payment, Per } from "./types";

const TARGET: Record<Per, string> = { day: "{n} trips today", week: "{n} trips this week", month: "{n} trips this month" };
const METHOD: Record<Payment["method"], string> = { cash: "Cash", upi: "UPI", bank: "Bank transfer" };

const TE_MONTHS = ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"];
/** "2026-12" -> "December 2026" */
export function useMonthName() {
  const { lang } = useLang();
  return useCallback(
    (month: string) => {
      const [y, m] = month.split("-");
      return lang === "te" ? `${TE_MONTHS[Number(m) - 1]} ${y}` : new Date(`${month}-15T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    },
    [lang],
  );
}

export function Targets({ list }: { list: Incentive[] }) {
  const t = useT();
  return (
    <>
      <Heading>{t("Incentives")}</Heading>
      <Card>
        {list.map((x) => {
          const reached = x.done >= x.trips;
          return (
            <View key={x.id} style={{ gap: 4, paddingVertical: 4 }}>
              <Line bold k={t(TARGET[x.per], { n: x.trips })} v={`+${rupee(x.amount)}`} color={c.greenDark} />
              <View style={{ height: 8, borderRadius: 99, backgroundColor: c.line, overflow: "hidden" }}>
                <View style={{ height: 8, borderRadius: 99, backgroundColor: c.green, width: `${Math.min(100, (x.done / x.trips) * 100)}%` }} />
              </View>
              <T small muted={!reached} bold={reached} color={reached ? c.greenDark : undefined}>
                {reached ? "✓ " : ""}{t("{done} done, {left} more to go", { done: x.done, left: Math.max(0, x.trips - x.done) })}
              </T>
            </View>
          );
        })}
        {list.length > 1 && <T small muted>{t("If you pass two targets in the same day, week or month, you get the higher one.")}</T>}
      </Card>
    </>
  );
}

export function MonthPage({ month }: { month: string }) {
  const t = useT();
  const monthName = useMonthName();
  const { data: m, error, reload } = useLoad<Month>(`/api/rider/earnings/${month}`);
  const trips = (n: number) => t(n === 1 ? "1 trip" : "{n} trips", { n });
  return (
    <Page title={monthName(month)} back onRefresh={reload}>
      <ErrorText text={error} />
      {!m && !error && <Loading />}
      {m && (
        <>
          <Card>
            <Stats>
              <Stat k={t("Total")} v={rupee(m.total)} color={c.greenDark} />
              <Stat k={t("Trips")} v={String(m.deliveries)} />
            </Stats>
            <Line k={t("Trip pay")} v={rupee(m.pay)} />
            <Line k={t("Tips")} v={rupee(m.tips)} />
            <Line k={t("Incentives")} v={rupee(m.bonus)} />
          </Card>
          {m.days.length === 0 && <Empty icon="📅" text={t("No deliveries in this month.")} />}
          {m.days.length > 0 && (
            <>
              <Heading>{t("Day by day")}</Heading>
              <Card>
                {m.days.map((d) => <Line key={d.date} k={`${dayName(d.date)} · ${trips(d.deliveries)}${d.bonus > 0 ? ` · 🎯 ${rupee(d.bonus)}` : ""}`} v={rupee(d.total)} />)}
              </Card>
            </>
          )}
        </>
      )}
    </Page>
  );
}

export function Payments() {
  const t = useT();
  const { data, error, reload } = useLoad<{ payments: Payment[] }>("/api/rider/payments", 60_000);
  return (
    <Page title={t("Payments received")} back onRefresh={reload}>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data?.payments.length === 0 && <Empty icon="💵" text={t("No payments yet. When the store pays you, it will show here.")} />}
      {data?.payments.map((p) => (
        <Card key={p.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <T bold>{t(METHOD[p.method])}</T>
              <T small muted>{dateTime(p.at)}</T>
              {p.note ? <T small muted>{p.note}</T> : null}
            </View>
            <T bold size={18} color={c.greenDark}>{rupee(p.amount)}</T>
          </Row>
        </Card>
      ))}
      {!!data?.payments.length && <T small muted>{t("Something wrong here? Tell the store.")}</T>}
    </Page>
  );
}
