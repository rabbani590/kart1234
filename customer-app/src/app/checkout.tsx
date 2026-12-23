import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { NeedLogin } from "@/components/account";
import { Bill } from "@/components/bill";
import { DeliveryTime, RiderNote } from "@/components/delivery-time";
import { OrderingFor, overLimit, ParentsOptions } from "@/components/others";
import { PickupChoice } from "@/components/pickup";
import { ClosedNotice } from "@/components/shops";
import { Btn, Card, Empty, Icon, Notice, Page, Radio, Txt, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { refreshCartShop, useCart, useCartLines, useCartShop } from "@/lib/cart";
import { isForParents, useCheckout } from "@/lib/checkout";
import { useBuyer, useFamily } from "@/lib/family";
import { addressText, rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { payMode, SIMULATED, usePay } from "@/lib/pay";
import { TogetherBox, TogetherHint } from "@/components/together";
import { useMyTogether, useTogether } from "@/lib/together";
import { useQuote } from "@/lib/quote";
import { defaultAddress, useSession } from "@/lib/session";
import { areaFor, useArea, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { clockIST, type OrderSlot } from "@/lib/website";
import type { Khata, Order, PaymentKind, Wallet } from "@/lib/types";

const ONLINE = { kind: "online", label: "Pay online", hint: "UPI (GPay, PhonePe, Paytm), cards and net banking" } as const;
const PAY_ICON: Record<PaymentKind, IconName> = {
  online: "phone-portrait-outline",
  cod: "cash-outline", upi: "phone-portrait-outline", card: "card-outline", netbanking: "business-outline",
  wallet: "wallet-outline", kart_wallet: "wallet", khata: "book-outline",
};

export default function Checkout() {
  const t = useT();
  const { loggedIn, addresses, user, refresh } = useSession();
  const { config, areaId, load } = useShop();
  const { count, lines } = useCartLines();
  const { coupon, setCoupon, tip, clear } = useCart();
  const { addressId: chosen, pickAddress: setChosen, hidePrices } = useCheckout();
  const { family, load: loadFamily } = useFamily();
  const buyer = useBuyer();
  const [pay, setPay] = useState<PaymentKind>("cod");
  const [money, setMoney] = useState<{ wallet?: Wallet; khata?: Khata }>({});
  const [pickedSlot, setSlot] = useState<OrderSlot | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const placing = useRef(false);

  const address = addresses.find((a) => a.id === chosen) ?? defaultAddress(addresses);
  const [wantsPickup, setWantsPickup] = useState(false);
  const here = useArea();
  // The area picks the store, so an order to collect goes by where the customer is, not by an address.
  const area = wantsPickup ? here : address && config ? areaFor(config.serviceAreas, address, areaId) : undefined;
  const q = useQuote(area?.id ?? areaId ?? undefined, wantsPickup);
  const pickup = wantsPickup;
  const total = q.quote?.total ?? 0;
  const shop = useCartShop();
  // Ordered with neighbours: only our own products, brought to the door after the shared order closes.
  const { group, look: lookTogether } = useMyTogether();
  const together = !shop && !pickup ? group : null;
  const togetherProblem = !together
    ? ""
    : area && area.id !== together.areaId
      ? t("This shared order is only for {area}. Pick an address there, or order on your own.", { area: t(together.areaName) })
      : q.quote && q.quote.subtotal < together.minItems
        ? t("Add items for {amount} or more to order with neighbours.", { amount: rupee(together.minItems) })
        : together.homes >= together.maxHomes
          ? t("This shared order is full. You can start your own.")
          : "";
  const slot = together ? null : pickedSlot;

  useFocusEffect(useCallback(() => {
    if (!loggedIn) return;
    void refresh();
    void loadFamily();
    void Promise.all([api<Wallet>("/api/me/wallet"), api<{ khata: Khata }>("/api/me/khata")]).then(([w, k]) =>
      setMoney({ wallet: w.ok ? w.data : undefined, khata: k.ok ? k.data.khata : undefined }));
  }, [loggedIn, refresh, loadFamily]));

  if (!loggedIn) return <NeedLogin title={t("Checkout")} />;
  if (!count && !busy) {
    return <Page title={t("Checkout")} bg={C.white}><Empty icon="🛒" title={t("Your cart is empty")} action={t("Start shopping")} onAction={() => router.dismissTo("/")} /></Page>;
  }

  /** Why this way to pay can't be used now, or a note about it. */
  function payNote(kind: PaymentKind, hint: string): { text: string; off?: boolean } {
    if (kind === "cod" && config && total > config.payments.codLimit) return { off: true, text: t("Cash on delivery is available for orders up to ₹{n}", { n: config.payments.codLimit }) };
    if (kind === "cod") return { text: t(pickup ? "Pay cash or UPI when you collect your order" : "Pay cash or UPI to the rider") };
    if (kind === "kart_wallet") {
      const have = money.wallet?.balance ?? 0;
      return have < total ? { off: true, text: t(payMode(config) === "off" ? "Balance {amount}" : "Balance {amount}. Add money in Wallet.", { amount: rupee(have) }) } : { text: t("Balance {amount}", { amount: rupee(have) }) };
    }
    if (kind === "khata") {
      if (money.khata?.status !== "approved") return { off: true, text: t("Ask for a khata from the Account page") };
      return money.khata.available < total
        ? { off: true, text: t("Only {amount} left on your khata this month", { amount: rupee(money.khata.available) }) }
        : { text: t("{amount} left. Pay by the end of the month.", { amount: rupee(money.khata.available) }) };
    }
    return { text: t(hint) };
  }

  // A local shop's order can't be paid online yet.
  const methods = [...(config?.payments.online && !shop ? [ONLINE] : []), ...(config?.payments.methods ?? [])].filter((m) => !shop || m.kind !== "khata").sort((a, b) => Number(b.kind === "cod") - Number(a.kind === "cod"));
  const payOff = methods.find((m) => m.kind === pay) ? payNote(pay, "").off : true;

  async function place() {
    if (placing.current || (!pickup && !address) || !q.quote || togetherProblem) return;
    placing.current = true;
    setBusy(true);
    setError("");
    const body = {
      items: JSON.parse(q.items), ...(pickup ? { pickup } : { addressId: address!.id }), areaId: area?.id, tip: pickup ? 0 : tip, expectedTotal: q.quote.total,
      ...(q.quote.coupon && !q.quote.groupPrice ? { coupon } : {}), // the server adds a gym's group price itself
      ...(slot && !shop ? { slot } : {}),
      ...(together ? { together: together.code } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(!pickup && address && isForParents(address) ? { forOther: { name: address.name, phone: address.phone, hidePrices } } : {}),
      ...(family?.isOwner && buyer ? { orderedBy: { id: buyer.id } } : {}),
    };
    // Paid online, the server places the order once the money has come. PaySheet takes it from there.
    const r = pay === "online" ? await usePay.getState().start({ purpose: "order", order: body }) : await api<{ order: Order }>("/api/orders", { body: { ...body, payment: { kind: pay } } });
    placing.current = false;
    if (r.ok) {
      if (!("order" in r.data)) return setBusy(false);
      useOrders.getState().put(r.data.order);
      if (together) useTogether.getState().setCode(null);
      setChosen(null); // the next order goes to the usual address again
      void load(true); // stock went down
      if (shop) void refreshCartShop(area?.id);
      router.dismissTo("/");
      router.push(`/order/${r.data.order.id}?placed=1`);
      clear();
      return;
    }
    setBusy(false);
    if (r.code === "offline" && pay !== "online") {
      // The answer got lost, so the order may have gone through: look before anyone orders twice.
      await useOrders.getState().load();
      const last = useOrders.getState().orders?.[0];
      const same = last && Date.now() - last.placedAt < 90_000 && last.lines.length === lines.length && last.lines.every((l) => lines.some((x) => x.product.id === l.productId && x.qty === l.qty));
      if (same) {
        router.dismissTo("/");
        router.push(`/order/${last.id}?placed=1`);
        clear();
        return;
      }
    }
    setError(r.error);
    if (r.code.startsWith("together_")) void lookTogether(); // it closed or filled up meanwhile
    if (r.code === "pickup_off") setWantsPickup(false);
    if (r.code === "bad_slot") setSlot(null); // it started meanwhile
    if (r.code.includes("coupon")) setCoupon(null); // the bill is worked out again without it
    if (r.code === "price_changed" || r.code === "out_of_stock") {
      void load(true);
      void refreshCartShop(area?.id);
      q.retry();
    }
  }

  return (
    <Page
      title={t("Checkout")}
      footer={
        <>
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
          <Btn title={!q.quote ? t("Place order") : pay === "online" ? t("Pay {amount}", { amount: rupee(total) }) : `${t("Place order")} · ${rupee(total)}`} busy={busy || (q.loading && !q.quote)}
            disabled={(!pickup && (!address || !area || q.quote?.store.zonePaused || q.quote?.store.delivers === false)) || !q.quote || payOff || !!togetherProblem || overLimit(buyer, total) || !q.quote.store.open} onPress={() => void place()} />
        </>
      }
    >
      {(q.place || pickup) && (q.place ? <PickupChoice place={q.place} pickup={pickup} onChange={setWantsPickup} /> : q.error ? <Btn kind="soft" title={t("Deliver to me")} onPress={() => setWantsPickup(false)} /> : null)}
      {together && <TogetherBox group={together} problem={togetherProblem} charged={!q.quote || q.quote.delivery > 0} />}
      {!together && !shop && !pickup && !!q.quote?.delivery && <TogetherHint group={null} />}
      {!pickup && <Card style={{ gap: 12 }}>
        <Txt size={16} heavy>{t("Delivery address")}</Txt>
        {addresses.map((a) => (
          <Pressable key={a.id} onPress={() => setChosen(a.id)} accessibilityRole="radio" accessibilityState={{ selected: a.id === address?.id }} style={{ flexDirection: "row", gap: 10 }}>
            <Radio on={a.id === address?.id} />
            <View style={{ flex: 1 }}>
              <Txt bold>{t(a.label)} · {a.name}</Txt>
              <Txt size={13} color={C.muted}>{addressText(a)}</Txt>
            </View>
            <Pressable onPress={() => router.push(`/address?id=${a.id}`)} hitSlop={10} accessibilityRole="button"><Txt bold color={C.green}>{t("Edit")}</Txt></Pressable>
          </Pressable>
        ))}
        <Btn small kind="soft" icon="add" title={t("Add a new address")} onPress={() => router.push("/address")} />
        {address && config && !area && <Notice kind="warn">{t("We don't deliver there yet. Pakkinti Basket is in Vuyyuru, Kankipadu, Pamarru and Pamidimukkala mandals.")}</Notice>}
        {address && isForParents(address) && <ParentsOptions name={address.name} phone={address.phone} />}
      </Card>}

      {area && <DeliveryTime slot={slot} onSlot={setSlot} minutes={shop?.etaMinutes ?? area.etaMinutes} nowOnly={!!shop || !!together} after={together ? clockIST(together.closesAt) : undefined} pickup={pickup} />}
      <RiderNote note={note} onNote={setNote} pickup={pickup} />

      <OrderingFor total={total} />

      <Card style={{ gap: 14 }}>
        <Txt size={16} heavy>{t("How will you pay?")}</Txt>
        {methods.map((m) => {
          const note = payNote(m.kind, m.hint);
          return (
            <Pressable key={m.kind} disabled={note.off} onPress={() => setPay(m.kind)} accessibilityRole="radio" accessibilityState={{ selected: pay === m.kind, disabled: note.off }}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: note.off ? 0.5 : 1 }}>
              <Radio on={pay === m.kind && !note.off} />
              <Icon name={PAY_ICON[m.kind] ?? "card-outline"} color={C.greenDark} />
              <View style={{ flex: 1 }}>
                <Txt bold size={15}>{t(pickup && m.kind === "cod" ? "Pay at the store" : m.label)}</Txt>
                <Txt size={12} color={C.muted}>{m.kind === "wallet" ? t("Paytm, PhonePe, Amazon Pay and more") : note.text}</Txt>
              </View>
            </Pressable>
          );
        })}
        {SIMULATED.includes(pay) && <Notice>{t("Test mode: online payment is not connected yet, so no money is taken.")}</Notice>}
      </Card>

      {shop && <Card onPress={() => router.push(`/shop/${shop.id}`)}><Txt bold>{shop.icon} {t("Ordering from {shop}", { shop: shop.name })}</Txt></Card>}
      {q.quote && !q.quote.store.open && (shop ? <ClosedNotice shop={shop} /> : <Notice kind="warn">{t("The store is closed now. We open at {time}.", { time: q.quote.store.opensAt })}</Notice>)}
      {!pickup && shop && q.quote?.store.delivers === false && <Notice kind="warn">{t("{shop} doesn't deliver to {area}.", { shop: shop.name, area: t(area?.name ?? "") })}</Notice>}
      {!pickup && q.quote?.store.zonePaused && <Notice kind="warn">{t("Deliveries to {area} are paused right now.", { area: t(area?.name ?? "") })}</Notice>}
      {q.couponError ? <Notice kind="warn">{t(q.couponError)}</Notice> : null}
      {q.quote && <Bill bill={q.quote} pickup={pickup} />}
      {q.error ? <><Notice kind="error">{t(q.error)}</Notice><Btn kind="plain" title={t("Try again")} onPress={q.retry} /></> : null}
      <Txt size={12} color={C.muted} center>{t("You can cancel free of charge until we start packing.")}{user?.phone ? ` ${t("Updates go to +91 {phone}.", { phone: user.phone })}` : ""}</Txt>
    </Page>
  );
}
