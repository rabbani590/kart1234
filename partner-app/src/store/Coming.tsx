// The coming week of daily deliveries and tiffins: what to buy or cook, for whom, and days off.
import { useState } from "react";
import { Pressable, View } from "react-native";
import { callPhone, dayName, plural } from "../format";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Loading, Note, Page, Pill, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import type { ComingDay } from "./types";

export const dayTotal = (d: ComingDay) => d.windows.reduce((n, w) => n + w.deliveries, 0);

export function Coming() {
  const { call, session } = useSession();
  const { data, error, reload } = useLoad<{ days: ComingDay[] }>("/api/owner/coming", 60_000);
  const action = useAction();
  const [ask, setAsk] = useState<ComingDay | null>(null);
  const [open, setOpen] = useState(""); // the list of customers that is open
  const setOff = (d: ComingDay, off: boolean) =>
    action.run(async () => {
      await call("PUT", `/api/owner/coming/${d.date}`, { off });
      await reload();
    });
  const any = data?.days.some((d) => d.off || d.windows.length > 0);
  const cooks = session!.kind === "restaurant";
  return (
    <Page title="Daily deliveries" back onRefresh={reload}>
      <ErrorText text={action.error || error} />
      <Note>{cooks ? "Tiffins that customers get every day. " : "Things customers get every day, like milk and eggs. "}The orders for a day come in after 8 PM the evening before.</Note>
      {!data && !error && <Loading />}
      {data && !any && <Empty icon={cooks ? "🍱" : "🥛"} text={cooks ? "No tiffins yet. Open a dish in Items and tick lunch or dinner under “Daily tiffin”, so customers can order it for every day." : "No daily deliveries yet. Customers start them under “Daily deliveries” in their app."} />}
      {any && data!.days.map((d) => (
        <Card key={d.date} style={d.off ? { backgroundColor: c.redBg, borderColor: c.red } : undefined}>
          <Row style={{ justifyContent: "space-between" }}>
            <T bold size={17}>{dayName(d.date)}</T>
            {d.off ? <Pill tone="bad" text="Day off" /> : <Pill tone={d.made ? "strong" : "good"} text={`${plural(dayTotal(d), "delivery", "deliveries")}${d.made && d.windows.length ? " · in Orders" : ""}`} />}
          </Row>
          {d.windows.map((w) => {
            const key = d.date + w.window;
            return (
              <View key={w.window} style={{ gap: 4 }}>
                <T bold color={c.greenDark}>🕒 {w.window} · {w.deliveries}</T>
                {w.items.map((i) => {
                  const short = !d.made && i.stock !== null && i.stock < i.qty;
                  return (
                    <Row key={i.productId}>
                      <T size={20}>{i.icon}</T>
                      <T style={{ flex: 1 }}><T bold>{i.qty} ×</T> {i.name}, {i.unit}</T>
                      {!d.made && i.stock !== null && <T small bold={short} muted={!short} color={short ? c.red : undefined}>{i.stock} in stock</T>}
                    </Row>
                  );
                })}
                <Pressable accessibilityRole="button" onPress={() => setOpen(open === key ? "" : key)} hitSlop={8}>
                  <T small bold color={c.greenDark}>{open === key ? "Hide customers" : "Show customers"}</T>
                </Pressable>
                {open === key && w.customers?.map((p, i) => (
                  <Row key={i}>
                    <View style={{ flex: 1 }}>
                      <T bold>{p.name} <T small muted>{p.area}{p.orderId ? ` · #${p.orderId}` : ""}</T></T>
                      <T small muted>{p.items}</T>
                    </View>
                    <Button kind="plain" label="Call" onPress={() => callPhone(p.phone)} style={{ minHeight: 38 }} />
                  </Row>
                ))}
              </View>
            );
          })}
          {!d.made && (d.off ? <Button kind="plain" label="Deliver on this day after all" onPress={() => setOff(d, false)} /> : <Button kind="plain" label="Take this day off" onPress={() => setAsk(d)} />)}
        </Card>
      ))}
      <Sheet title={ask ? `Day off on ${dayName(ask.date)}?` : ""} open={!!ask} onClose={() => setAsk(null)}>
        <T>{ask && dayTotal(ask) > 0 ? `${plural(dayTotal(ask), "customer")} will get nothing on that day. We tell them the evening before, and they pay nothing for it.` : "No daily deliveries on that day."} Ordinary orders are not changed by this.</T>
        <Button
          kind="danger"
          label="Yes, take the day off"
          onPress={async () => {
            await setOff(ask!, true);
            setAsk(null);
          }}
        />
      </Sheet>
    </Page>
  );
}
