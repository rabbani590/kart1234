import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { NeedLogin, StatusTag, useReorder } from "@/components/account";
import { AlertsCard } from "@/components/alerts";
import { Bill } from "@/components/bill";
import { LunchPeople } from "@/components/lunch";
import { PickupCard } from "@/components/pickup";
import { SentPhotos } from "@/components/photos";
import { RiderMap, type RiderNow } from "@/components/map";
import { TogetherCard } from "@/components/together";
import { ShareWithParents } from "@/components/others";
import { RateSheet, ReceiptButton } from "@/components/reviews";
import { ReportSheet, REPORT_KINDS } from "@/components/report";
import { Btn, Card, Emoji, Empty, Icon, Loading, Notice, Page, Radio, Sheet, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, rupee, time } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { paidOnline } from "@/lib/pay";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Order } from "@/lib/types";
import { clockIST, orderSlotLabel, sharesDelivery, waitsForNeighbours } from "@/lib/website";

const STEPS = [
  { label: "Order placed", note: "We have received your order", at: ["new"] },
  { label: "Packing your items", note: "A Pakkinti Basket partner is packing your order", at: ["picking", "packed"] },
  { label: "Out for delivery", note: "Your rider is on the way", at: ["out"] },
  { label: "Delivered", note: "Enjoy your groceries!", at: ["delivered"] },
];
const PICKUP_STEPS = [
  STEPS[0],
  { label: "Packing your items", note: "The store is packing your order", at: ["picking"] },
  { label: "Ready to collect", note: "Come to the store and show your code", at: ["packed"] },
  { label: "Collected", note: "Thank you for shopping with us!", at: ["delivered"] },
];
const BANK_REFUND = {
  waiting: "{amount} is going back to the account you paid from. Banks take up to 10 working days.",
  sent: "{amount} is going back to the account you paid from. Banks take up to 10 working days.",
  done: "{amount} was sent back to the account you paid from.",
  wallet: "Your bank could not take back {amount}, so it is in your Pakkinti wallet.",
};
const REPORT_MS = 48 * 3600_000;
const REFRESH_MS = 8000;

export default function OrderScreen() {
  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const t = useT();
  const unit = useUnit();
  const loggedIn = useSession((s) => s.loggedIn);
  const order = useOrders((s) => s.orders?.find((o) => o.id === id)) ?? null;
  const [own, setOwn] = useState<Order | null>(null); // opened from a link before the list was loaded
  const [rider, setRider] = useState<RiderNow | null>(null);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"cancel" | "report" | "rate" | null>(null);
  const reorder = useReorder();
  const areas = useShop((s) => s.config?.serviceAreas);
  const o = own ?? order;

  const accept = useCallback((x: Order) => {
    setOwn(x);
    useOrders.getState().put(x);
  }, []);

  const load = useCallback(async () => {
    const r = await api<{ order: Order }>(`/api/orders/${id}`);
    if (!r.ok) return setError(r.error);
    setError("");
    accept(r.data.order);
    if (r.data.order.status === "out") {
      const who = await api<RiderNow>(`/api/orders/${id}/rider`);
      if (who.ok) setRider(who.data);
      else if (who.status === 401 || who.status === 404) setRider(null); // offline for a moment: keep the last picture
    }
  }, [id, accept]);

  const live = !o || (!o.progress.delivered && !o.progress.cancelled);
  useFocusEffect(useCallback(() => {
    if (!loggedIn) return;
    void load();
    if (!live) return;
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load, live, loggedIn]));

  if (!loggedIn) return <NeedLogin title={t("Track order")} />;
  if (!o) return <Page title={t("Track order")}>{error ? <Empty icon="🧾" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />}</Page>;

  const p = o.progress;
  const steps = o.pickup ? PICKUP_STEPS : STEPS;
  // The server's time is for the town (10 minutes); villages further out take longer. For a local shop it is already exact.
  const further = o.shop ? 0 : Math.max(0, (areas?.find((a) => a.id === o.areaId)?.etaMinutes ?? 10) - 10);
  const deliveredAt = o.fulfilment?.deliveredAt ?? o.statusHistory?.find((h) => h.status === "delivered")?.at;
  const canReport = p.delivered && !!deliveredAt && Date.now() - deliveredAt < REPORT_MS;
  const man = rider?.rider ?? (o.riderAssigned ? o.rider : null);
  const onMap = o.status === "out" && rider?.assigned ? rider : null;
  const pending = o.lines.filter((l) => o.fulfilment?.lines[l.productId]?.sub?.status === "pending");

  return (
    <Page title={t(live ? "Track order" : "Order details")} sub={`#${o.id} · ${dateTime(o.placedAt)}`} onRefresh={load} right={<StatusTag status={o.status} pickup={!!o.pickup} />}>
      {placed && live && <Notice>🎉 {t("Order placed! We'll keep you posted here.")}</Notice>}
      {live && <AlertsCard ask={!!placed} />}
      {error ? <Notice kind="warn">{t(error)}</Notice> : null}

      <View style={{ backgroundColor: p.cancelled ? C.muted : C.green, borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center" }} accessibilityLiveRegion="polite">
        <View style={{ flex: 1, gap: 2 }}>
          {p.cancelled ? (
            <>
              <Txt size={21} heavy color={C.white}>{t("Order cancelled")}</Txt>
              <Txt size={13} color={C.white}>
                {o.cancel?.by === "store" ? t("The store cancelled this order.") : ""}{" "}
                {o.cancel?.refund ? t(o.cancel.refundTo === "source" ? "{amount} is refunded to the account you paid from." : "{amount} was refunded to your Pakkinti wallet.", { amount: rupee(o.cancel.refund) }) : t("No payment was taken.")}
              </Txt>
            </>
          ) : p.delivered ? (
            <>
              <Txt size={22} heavy color={C.white}>{t(o.pickup ? "Collected" : "Delivered")} 🎉</Txt>
              <Txt size={13} color={C.white}>{t("Thanks for shopping with Pakkinti Basket.")}</Txt>
            </>
          ) : waitsForNeighbours(o, Date.now()) ? (
            <>
              <Txt size={13} color={C.white}>{t("Waiting for your neighbours")}</Txt>
              <Txt size={24} heavy color={C.white}>{t("Open until {time}", { time: clockIST(o.together!.closesAt) })}</Txt>
              <Txt size={13} color={C.white}>{t("We pack and deliver after that.")}</Txt>
            </>
          ) : o.pickup && !(o.slot && p.step < 2) ? (
            <>
              <Txt size={22} heavy color={C.white}>{t(steps[p.step].label)}</Txt>
              <Txt size={13} color={C.white}>{o.shop && p.step === 1 ? t("{shop} is getting your order ready", { shop: o.shop.name }) : t(p.step ? steps[p.step].note : "We send you a message when your order is ready to collect.")}</Txt>
            </>
          ) : o.slot && p.step < 2 ? (
            <>
              <Txt size={13} color={C.white}>{t(o.pickup ? "Collection time" : "Delivery time")}</Txt>
              <Txt size={24} heavy color={C.white}>{orderSlotLabel(o.slot, Date.now(), t)}</Txt>
              <Txt size={13} color={C.white}>{t(steps[p.step].note)}</Txt>
            </>
          ) : (
            <>
              <Txt size={13} color={C.white}>{o.shop && p.step === 1 ? t("{shop} is getting your order ready", { shop: o.shop.name }) : t(steps[p.step].note)}</Txt>
              <Txt size={27} heavy color={C.white}>{t("About {n} minutes", { n: onMap?.etaMinutes ?? Math.max(1, Math.ceil(p.secondsLeft / 60)) + further })}</Txt>
            </>
          )}
        </View>
        <Emoji size={46}>{p.cancelled ? "🚫" : o.pickup ? (p.step >= 2 ? "🏪" : "🛍️") : p.delivered ? "🏠" : p.step >= 2 ? "🛵" : "🛍️"}</Emoji>
      </View>

      {!p.cancelled && o.together && <TogetherCard order={o} />}

      {onMap && <RiderMap data={onMap} />}

      {o.forOther && !p.cancelled && <ShareWithParents to={o.forOther} orderId={o.id} />}

      {o.pickup && !p.cancelled && <PickupCard place={o.pickup} code={live ? o.deliveryCode : undefined} />}
      {live && !o.pickup && o.deliveryCode && (
        <View style={{ borderWidth: 1.5, borderColor: C.green, backgroundColor: C.mint, borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Txt bold>{t("Delivery code")}</Txt>
            <Txt size={12} color={C.muted}>{t("Tell this code to the rider only when you get your order.")}</Txt>
          </View>
          <Txt size={28} heavy color={C.greenDeep} style={{ letterSpacing: 5 }}>{o.deliveryCode}</Txt>
        </View>
      )}

      {live && pending.map((l) => <Replacement key={l.productId} order={o} productId={l.productId} onDone={accept} />)}

      {!p.cancelled && (
        <Card style={{ gap: 0 }}>
          {steps.map((step, i) => {
            const done = i <= p.step;
            const at = i === 0 ? o.placedAt : i === 3 ? deliveredAt : o.statusHistory?.find((h) => step.at.includes(h.status))?.at;
            return (
              <View key={step.label} style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ alignItems: "center" }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: done ? C.green : C.line, alignItems: "center", justifyContent: "center" }}>
                    {done ? <Icon name="checkmark" size={17} color={C.white} /> : <Txt size={12} bold color={C.muted}>{i + 1}</Txt>}
                  </View>
                  {i < 3 && <View style={{ width: 2, flex: 1, minHeight: 20, backgroundColor: i < p.step ? C.green : C.line }} />}
                </View>
                <View style={{ flex: 1, paddingBottom: i < 3 ? 14 : 0 }}>
                  <Txt bold color={done ? C.ink : C.muted}>{t(step.label)}</Txt>
                  <Txt size={12} color={C.muted}>{done && at ? time(at) : o.shop && i === 1 ? t("{shop} is getting your order ready", { shop: o.shop.name }) : o.shop && i === 3 ? t("Enjoy your order!") : t(step.note)}</Txt>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      {live && !o.pickup && (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" }}><Emoji size={24}>🛵</Emoji></View>
          {man ? (
            <>
              <View style={{ flex: 1 }}>
                <Txt bold size={15}>{man.name}</Txt>
                <Txt size={12} color={C.muted}>{[man.rating && `★ ${man.rating}`, man.vehicle].filter(Boolean).join(" · ")}</Txt>
              </View>
              <Btn small kind="soft" icon="call" title={t("Call")} onPress={() => void Linking.openURL(`tel:${man.phone.replace(/\s/g, "")}`)} />
            </>
          ) : <Txt size={13} color={C.muted} style={{ flex: 1 }}>{t("Your rider's name and phone number will show here.")}</Txt>}
        </Card>
      )}

      {o.shop && !o.pickup && (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Emoji size={30}>{o.shop.icon}</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold size={15}>{o.shop.name}</Txt>
            {o.shop.address ? <Txt size={12} color={C.muted}>{o.shop.address}</Txt> : null}
          </View>
          {o.shop.phone ? <Btn small kind="soft" icon="call" title={t("Call")} onPress={() => void Linking.openURL(`tel:${o.shop!.phone.replace(/[^\d+]/g, "")}`)} /> : null}
        </Card>
      )}

      <Card style={{ gap: 12 }}>
        <Txt size={16} heavy>{t("Items")}</Txt>
        {o.lines.map((l) => {
          const pack = o.fulfilment?.lines[l.productId];
          const sub = pack?.sub?.status === "approved" ? pack.sub : null;
          const gone = (pack?.missing ?? 0) + (pack?.sub?.status === "rejected" ? pack.sub.qty : 0);
          return (
            <View key={l.productId} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Emoji size={28}>{l.icon}</Emoji>
              <View style={{ flex: 1 }}>
                <Txt bold>{t(l.name)}</Txt>
                <Txt size={12} color={C.muted}>{unit(l.unit)} × {l.qty}</Txt>
                {sub && <Txt size={12} bold color={C.amber}>{t("Replaced with {name} × {n}", { name: t(sub.name), n: sub.qty })}</Txt>}
                {gone > 0 && <Txt size={12} bold color={C.red}>{t("{n} not available, refunded", { n: gone })}</Txt>}
              </View>
              <Txt bold>{rupee(l.price * l.qty)}</Txt>
            </View>
          );
        })}
      </Card>

      {o.lunch && <LunchPeople lunch={o.lunch} />}

      {!!o.bankRefunds?.length && (
        <Card>
          <Txt bold>{t("Refunds")}</Txt>
          {o.bankRefunds.map((r) => <Txt key={r.id} size={13} color={C.muted}>{r.status === "done" || r.status === "wallet" ? "✅" : "⏳"} {t(BANK_REFUND[r.status], { amount: rupee(r.amount) })}</Txt>)}
        </Card>
      )}

      <Bill bill={o} pickup={!!o.pickup} />

      <Card>
        {!o.pickup && <><Txt bold>{t("Delivering to")}</Txt><Txt size={13} color={C.muted}>{o.address}</Txt></>}
        {o.note ? <Txt size={13} color={C.muted}>📝 {o.note}</Txt> : null}
        <Txt bold style={{ marginTop: o.pickup && !o.note ? 0 : 6 }}>{t("Payment")}</Txt>
        <Txt size={13} color={C.muted}>{t(o.payment)}</Txt>
        {o.orderedBy && <Txt size={13} color={C.muted}>👤 {t("Ordered by {name}", { name: o.orderedBy.name })}</Txt>}
      </Card>

      {!!o.issues?.length && (
        <Card>
          <Txt bold>{t("Problems you reported")}</Txt>
          {o.issues.map((i) => (
            <View key={i.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Txt size={13} style={{ flex: 1 }}>{t(o.lines.find((l) => l.productId === i.productId)?.name ?? "Item")} × {i.qty} · {t(REPORT_KINDS.find((k) => k.id === i.kind)?.label ?? i.kind)}</Txt>
              <Txt size={13} bold color={i.status === "refunded" ? C.greenDark : C.amber}>
                {i.status === "refunded" ? t("{amount} refunded", { amount: rupee(i.refund) }) : t(i.status === "declined" ? "Not refunded" : "Under review")}
              </Txt>
            </View>
            <SentPhotos ids={i.photos ?? []} />
            </View>
          ))}
        </Card>
      )}

      {canReport && <Btn kind="soft" icon="alert-circle-outline" title={t("Report a problem")} onPress={() => setSheet("report")} />}
      {o.review && <Btn kind="soft" icon="star-outline" title={t(o.review === "done" ? "Change your rating" : "Rate this order")} onPress={() => setSheet("rate")} />}
      {(p.delivered || (p.cancelled && !!o.cancel?.refund)) && <ReceiptButton orderId={o.id} />}
      {!live && <Btn icon="repeat" title={t("Order again")} onPress={() => void reorder(o)} />}
      {live && p.step < 2 && sharesDelivery(o) && <Txt size={13} color={C.muted}>{t("Your neighbours share this delivery, so it can't be cancelled here any more. Please call the store if something is wrong.")}</Txt>}
      {o.canCancel && <Btn kind="danger" title={t("Cancel order")} onPress={() => setSheet("cancel")} />}
      <Btn kind="plain" icon="chatbubble-ellipses-outline" title={t("Write a complaint, with photos")} onPress={() => router.push(`/complaints/new?order=${o.id}`)} />
      <Btn kind="plain" icon="call-outline" title={t("Need help? Call the store")} onPress={() => router.push("/help")} />

      <CancelSheet order={o} open={sheet === "cancel"} onClose={() => setSheet(null)} onDone={accept} />
      {sheet === "rate" && <RateSheet orderId={o.id} onClose={() => setSheet(null)} onSaved={() => void load()} />}
      {sheet === "report" && <ReportSheet order={o} onClose={() => setSheet(null)} onDone={accept} />}
    </Page>
  );
}

const WAIT_S = 90; // the packer may go on without an answer after this

function Replacement({ order, productId, onDone }: { order: Order; productId: number; onDone: (o: Order) => void }) {
  const t = useT();
  const unit = useUnit();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const line = order.lines.find((l) => l.productId === productId)!;
  const sub = order.fulfilment!.lines[productId].sub!;
  const left = Math.max(0, Math.ceil(WAIT_S - (now - (sub.askedAt ?? now)) / 1000));
  const less = line.price - (sub.price ?? line.price);

  async function answer(approve: boolean) {
    setBusy(true);
    const r = await api<{ order: Order }>(`/api/orders/${order.id}/replacements/${productId}`, { body: { approve } });
    setBusy(false);
    if (r.ok) onDone(r.data.order);
    else setError(r.error);
  }

  return (
    <View style={{ borderWidth: 2, borderColor: "#F7C566", backgroundColor: C.amberSoft, borderRadius: 16, padding: 14, gap: 8 }}>
      <Txt size={16} heavy>{t("Approve this replacement?")}</Txt>
      <Txt size={13} color={C.muted}>{t("{name} is out of stock.", { name: t(line.name) })}</Txt>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.white, borderRadius: 12, padding: 10 }}>
        <Emoji size={30}>{sub.icon}</Emoji>
        <View style={{ flex: 1 }}>
          <Txt bold>{t(sub.name)} ({unit(sub.unit)}) × {sub.qty}</Txt>
          <Txt size={12} color={C.muted}>{less > 0 ? t("Costs less: we refund {amount}", { amount: rupee(less * sub.qty) }) : t("Same price as your item, no extra charge")}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small style={{ flex: 1 }} title={t("Yes, replace")} busy={busy} onPress={() => void answer(true)} />
        <Btn small style={{ flex: 1 }} kind="plain" title={t("No, refund it")} disabled={busy} onPress={() => void answer(false)} />
      </View>
      <Txt size={12} color={C.muted}>{left ? t("No answer in {n} sec means we refund it.", { n: left }) : t("The packer may now go ahead without it.")}</Txt>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
    </View>
  );
}

const REASONS = ["Ordered by mistake", "Want to change items", "Delivery is taking too long", "Found a better price", "Wrong address", "Other"];

function CancelSheet({ order, open, onClose, onDone }: { order: Order; open: boolean; onClose: () => void; onDone: (o: Order) => void }) {
  const t = useT();
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Sheet open={open} title={t("Cancel this order?")} onClose={onClose}>
      <Txt color={C.muted}>{order.paid ? t(paidOnline(order) ? "{amount} goes back to the account you paid from. Banks take up to 10 working days." : "{amount} goes back to your Pakkinti wallet right away.", { amount: rupee(order.total) }) : t("You haven't paid anything, so there is nothing to refund.")}</Txt>
      {REASONS.map((r) => (
        <Pressable key={r} onPress={() => setReason(r)} accessibilityRole="radio" accessibilityState={{ selected: r === reason }} style={{ flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 7 }}>
          <Radio on={r === reason} /><Txt size={15}>{t(r)}</Txt>
        </Pressable>
      ))}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      <Btn kind="danger" title={t("Cancel order")} busy={busy} onPress={async () => {
        setBusy(true);
        const r = await api<{ order: Order }>(`/api/orders/${order.id}/cancel`, { body: { reason } });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        onDone(r.data.order);
        void useSession.getState().refresh(); // the wallet may have changed
        onClose();
      }} />
      <Btn kind="plain" title={t("Keep my order")} onPress={onClose} />
    </Sheet>
  );
}
