"use client";

import { SAMPLE_DATA } from "@/lib/sample-data";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddressSection } from "@/components/checkout/AddressSection";
import { CouponBox } from "@/components/checkout/CouponBox";
import { DeliverySection, slotLabel } from "@/components/checkout/DeliverySection";
import { PickupChoice, usePickupPlace } from "@/components/checkout/PickupChoice";
import { PaymentSection } from "@/components/checkout/PaymentSection";
import { couponDiscount, couponError, type Coupon } from "@/lib/checkout/coupons";
import {
  describePayment,
  KART_WALLET,
  processPayment,
  paymentTabs,
  validatePayment,
  type PayMode,
  type PaymentChoice,
} from "@/lib/checkout/payments";
import { productById } from "@/lib/api";
import { pickupTotals } from "@/lib/pricing";
import { computeTotals, useCart } from "@/lib/store/cart";
import { defaultAddress, formatAddress, useAccount } from "@/lib/store/account";
import { useCheckout, useStoresReady, type DeliverySlot, type PlacedOrder } from "@/lib/store/checkout";
import { useOrders } from "@/lib/store/orders";
import { areaForAddress, notServedText } from "@/lib/data/serviceability";
import { useAreas } from "@/lib/store/areas";
import { useLocation } from "@/lib/store/location";
import { useUser } from "@/lib/store/user";
import { refreshMoney } from "@/lib/account-sync";
import { pullCatalog, pullSettings } from "@/lib/store-sync";
import { apiFetch } from "@/lib/backend";
import { keepReceipt, startOnlinePayment } from "@/lib/pay-online";
import { useWallet } from "@/lib/store/wallet";
import { useMyTogether, useTogether } from "@/lib/store/together";
import { clockIST, type OrderTogether } from "@/lib/together";
import { TogetherBox, TogetherHint } from "@/components/together/TogetherBox";
import { useRehydrate } from "@/lib/store/wishlist";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { FeeRows, useOrderBlocker } from "@/components/store/StoreStatus";
import { useStoreNow } from "@/lib/store/store-settings";
import { useStockIssues } from "@/lib/store/catalog-admin";
import { useKhataNow } from "@/components/khata/useKhataNow";
import { useGym } from "@/components/gym/useGym";
import { FamilyOrderingAs, useFamilyBuyer } from "@/components/family/FamilyOrderingAs";
import { useCartShop } from "@/lib/store/shops";
import type { OrderShop } from "@/lib/orders";
import { isForParents, useForParents } from "@/lib/store/for-parents";

export function CheckoutView({ payMode }: { payMode: PayMode }) {
  const ready = useStoresReady();
  const loggedIn = useUser((s) => !!s.user);
  if (!ready) return <CheckoutSkeleton />;
  if (!loggedIn) return <LoginPrompt />;
  return <Checkout payMode={payMode} />;
}

function Checkout({ payMode }: { payMode: PayMode }) {
  const router = useRouter();
  const items = useCart((s) => s.items);
  const clearCart = useCart((s) => s.clear);
  const addresses = useAccount((s) => s.addresses);
  const selectedId = useCheckout((s) => s.selectedAddressId);
  const recordOrder = useCheckout((s) => s.recordOrder);

  const [pickedSlot, setSlot] = useState<DeliverySlot>({ kind: "instant" });
  const [pickedTip, setTip] = useState(0);
  const [note, setNote] = useState("");
  const [chosenPayment, setPayment] = useState<PaymentChoice>(payMode === "gateway" ? { kind: "online" } : payMode === "demo" ? { kind: "upi", app: "gpay" } : { kind: "cod", mode: "cash" });
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const tr = useT();
  const khata = useKhataNow();
  const buyer = useFamilyBuyer();
  const gym = useGym();
  useRehydrate(useWallet);
  const walletBalance = useWallet((s) => s.balance);

  const address = addresses.find((a) => a.id === selectedId) ?? defaultAddress({ addresses });
  // Fees, pauses and the order itself go by where the address is.
  const pickedArea = useLocation((s) => s.area);
  const pickedAreaId = pickedArea.id;
  useAreas((s) => s.added); // towns the admin added count too
  const place = usePickupPlace(items, pickedAreaId);
  const [wantsPickup, setWantsPickup] = useState(false);
  const pickup = wantsPickup && !!place;
  // The area picks the store, so an order to collect goes by where the shopper is, not by an address.
  const area = pickup ? pickedArea : address ? areaForAddress(address.pincode, formatAddress(address), pickedAreaId) : null;
  const { fees } = useStoreNow(area);
  const blocker = useOrderBlocker(area, pickup);
  const local = useCartShop(area?.id);
  // The option picked, unless this order can't be paid that way (a local shop's items came into the cart).
  const payment: PaymentChoice = paymentTabs(payMode, !!local).some((x) => x.kind === chosenPayment.kind) ? chosenPayment : { kind: "cod", mode: "cash" };
  const byKartWallet = payment.kind === "wallet" && payment.wallet === KART_WALLET;
  const eta = local ? (local.reach?.etaMinutes ?? local.shop?.etaMinutes ?? 30) : undefined;
  const minutes = eta ?? area?.etaMinutes ?? pickedArea.etaMinutes; // the usual time to this address
  const stockIssues = useStockIssues(items);
  const full = computeTotals(items, fees);
  const t = pickup ? pickupTotals(full) : full;
  // Coupons and the gym's group price are for our own products. An order has one of them: a coupon that works wins.
  const applied = coupon && couponDiscount(coupon, t) ? coupon : (gym?.price ?? null);
  const discount = local ? 0 : couponDiscount(applied, t);
  const tip = pickup ? 0 : pickedTip;
  const grand = Math.max(0, t.grand - discount + tip);
  // Ordered with neighbours: only our own products, delivered to the door after the shared order closes.
  const { group, look: lookTogether } = useMyTogether();
  const together = group?.open && !group.myOrderId && !local && !pickup ? group : null;
  const togetherProblem = !together
    ? ""
    : area && area.id !== together.areaId
      ? tr("This shared order is only for {area}. Pick an address there, or order on your own.", { area: tr(together.areaName) })
      : t.subtotal < together.minItems
        ? tr("Add items for {amount} or more to order with neighbours.", { amount: rupee(together.minItems) })
        : together.homes >= together.maxHomes
          ? tr("This shared order is full. You can start your own.")
          : "";
  const slot: DeliverySlot = together ? { kind: "instant" } : pickedSlot;

  if (!t.count && local && !local.page && !local.gone) return <CheckoutSkeleton />;
  // Shown over the page, not instead of it: if the payment fails the shopper is still where they were.
  const processing = placing && <Processing payment={payment} grand={grand} />;
  if (!t.count) return processing || <EmptyCart />;

  async function placeOrder() {
    setError(null);
    if (!pickup && !address) return setError(tr("Add a delivery address first"));
    if (!area) return setError(tr(notServedText(address?.pincode ?? "")));
    if (blocker) return setError(blocker);
    if (togetherProblem) return setError(togetherProblem);
    if (stockIssues.length) return setError(tr("Some items sold out. Update your cart to continue."));
    if (payment.kind === "khata" && khata.status !== "approved") return setError(tr("Your khata is not active yet. Choose another payment method."));
    if (byKartWallet && walletBalance < grand) return setError(tr("Your Pakkinti wallet has {amount}. Add money or choose another payment method.", { amount: rupee(walletBalance) }));
    if (buyer.overLimit(grand)) return setError(buyer.overLimit(grand));
    const pay: PaymentChoice = payment.kind === "khata" ? { ...payment, available: khata.available } : payment;
    const payErr = validatePayment(pay, grand, new Date());
    if (payErr) return setError(tr(payErr));
    setPlacing(true);
    const res = await processPayment(payment);
    if (!res.ok) {
      setPlacing(false);
      setError(tr(res.error));
      return;
    }
    // Place it on the server: it re-checks prices, coupon, stock and store hours,
    // and gives the order its number.
    const areaId = area.id;
    const forOther = !pickup && address && isForParents(address)
      ? { name: address.name, phone: address.phone, hidePrices: useForParents.getState().hidePrices }
      : undefined;
    const orderSlot = slot.kind === "scheduled" && !local ? { date: slot.date, window: slot.window } : undefined;
    const orderedBy = buyer.member ? { id: buyer.member.id, name: buyer.member.name } : undefined;
    const payLine = describePayment(payment, pickup);
    const addressText = pickup ? `Store pickup · ${place!.name}, ${place!.address}` : `${address!.label} · ${formatAddress(address!)}`;
    const wanted = {
      items,
      ...(pickup ? { pickup: true } : { address: addressText, pincode: address!.pincode, spot: address!.spot }),
      areaId,
      coupon: discount && applied === coupon ? coupon?.code : undefined, // the server adds the group price itself
      tip,
      fees: t.fees,
      forOther,
      orderedBy,
      slot: orderSlot,
      note: note.trim() || undefined,
      together: together?.code,
      expectedTotal: grand, // never charge anything but the total on this page
    };
    const receipt: Omit<PlacedOrder, "id"> = {
      placedAt: new Date().toISOString(),
      items: Object.entries(items).flatMap(([id, qty]) => {
        const p = productById(Number(id));
        return p ? [{ id: p.id, name: p.name, unit: p.unit, icon: p.icon, price: p.price, qty }] : [];
      }),
      ...(pickup ? { pickup: place! } : { address: address! }),
      ...(local?.shop ? { shop: { name: local.shop.name, etaMinutes: eta! } } : {}),
      slot,
      etaMinutes: minutes,
      payment: payLine,
      paymentKind: payment.kind,
      paid: payment.kind !== "cod" && payment.kind !== "khata",
      coupon: discount ? applied?.code : undefined,
      bill: {
        subtotal: t.subtotal,
        delivery: t.delivery,
        handling: t.handling,
        fees: t.fees,
        discount,
        tip,
        grand,
        saved: t.saved + discount,
      },
    };
    const refused = (r: { status: number; code: string; error: string }) => {
      setPlacing(false);
      void refreshMoney(); // the balance or limit shown here may be old
      if (r.status === 401) {
        useUser.getState().forget();
        useUser.getState().setLoginOpen(true);
      }
      if (r.code.startsWith("together_")) void lookTogether(); // it closed or filled up meanwhile
      if (r.code === "price_changed") void Promise.all([pullSettings(), pullCatalog()]); // show the new bill
      if (r.code.includes("coupon")) setCoupon(null); // it ended or was used meanwhile: show the bill without it
      setError(tr(r.error));
    };
    if (payment.kind === "online") {
      // Pay first: the server places the order once the money has come (/pay/[id] shows the result).
      const started = await startOnlinePayment({ purpose: "order", order: wanted });
      if (!started.ok) return refused(started);
      keepReceipt(started.data.payment.id, receipt);
      router.push(`/pay/${started.data.payment.id}`);
      return;
    }
    const server = await apiFetch<{ order: { id: string; shop?: OrderShop; together?: OrderTogether; delivery: number; total: number } }>("/api/orders", {
      body: { ...wanted, payment: { kind: byKartWallet ? "kart_wallet" : payment.kind, label: payLine } },
    });
    // Items the store admin added in this browser only aren't on the server yet; keep those orders on this device.
    // Khata and Pakkinti Wallet orders need the server, which keeps those books.
    // On the live site every order does: one saved only on this phone would never reach the store.
    const needsServer = !SAMPLE_DATA || !!local || pickup || !!together || payment.kind === "khata" || byKartWallet;
    if (!server.ok && (needsServer || server.code !== "unknown_product")) {
      return refused(server);
    }
    // Hand the order to tracking (/order/[id]) and keep a detailed receipt for the placed page.
    const tracked = useOrders.getState().placeOrder({
      id: server.ok ? server.data.order.id : undefined,
      shop: server.ok ? server.data.order.shop : undefined,
      waitForStore: server.ok, // tracking follows the status the store sets
      items,
      address: addressText,
      pickup: pickup ? place! : undefined,
      payment: payLine,
      totals: { ...t, grand },
      areaId,
      tip,
      ...(discount ? { coupon: applied!.code, discount } : {}),
      orderedBy,
      forOther,
      slot: orderSlot,
      note: note.trim() || undefined,
      together: server.ok ? server.data.order.together : undefined,
    });
    if (together) useTogether.getState().setCode(null);
    recordOrder({ ...receipt, id: tracked.id });
    void refreshMoney();
    router.replace(`/order/${tracked.id}/placed`);
    clearCart();
  }

  const payLabel =
    payment.kind === "cod" || payment.kind === "khata" ? tr("Place order · {amount}", { amount: rupee(grand) }) : tr("Pay {amount}", { amount: rupee(grand) });

  return (
    <div className="mx-auto mt-5 mb-28 max-w-6xl md:mb-10">
      {processing}
      <div className="mb-4 flex items-center gap-3">
        <Link href="/cart" aria-label={tr("Back to cart")} className="grid h-9 w-9 place-items-center rounded-full bg-kart-offwhite hover:bg-kart-mint">
          ‹
        </Link>
        <h1 className="text-2xl font-extrabold">{tr("Checkout")}</h1>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          {place && <PickupChoice place={place} pickup={pickup} onChange={(v) => { setWantsPickup(v); setError(null); }} />}
          {together && <TogetherBox group={together} problem={togetherProblem} charged={t.delivery > 0} />}
          {!together && !local && !pickup && t.delivery > 0 && <TogetherHint group={null} />}
          {!pickup && <AddressSection />}
          <DeliverySection slot={slot} onSlot={setSlot} tip={tip} onTip={setTip} note={note} onNote={setNote} eta={minutes} nowOnly={!!local || !!together} after={together ? clockIST(together.closesAt) : undefined} pickup={pickup} />
          <FamilyOrderingAs grand={grand} />
          <PaymentSection value={payment} onChange={(p) => { setPayment(p); setError(null); }} grand={grand} mode={payMode} local={!!local} pickup={pickup} />
        </div>

        <aside className="flex min-w-0 flex-col gap-3 rounded-3xl bg-kart-offwhite p-3.5 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-white p-3.5">
            {local?.shop && <p className="mb-1 truncate font-bold text-kart-green-dark">{local.shop.icon} {local.shop.name}</p>}
            <h3 className="mb-2 text-base font-bold">
              {tr(t.count > 1 ? "{n} items" : "{n} item", { n: t.count })} ·{" "}
              {pickup && slot.kind === "instant" ? `🏪 ${tr("Store pickup")}` : together ? tr("After {time}", { time: clockIST(together.closesAt) }) : slot.kind === "instant" ? `⚡ ${tr("{n} min", { n: minutes })}` : slotLabel(slot, tr, minutes)}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(items).map(([id, q]) => {
                const p = productById(Number(id));
                if (!p) return null;
                return (
                  <span key={id} title={`${tr(p.name)} × ${q}`} className="relative grid h-12 w-12 place-items-center rounded-xl bg-kart-offwhite text-2xl">
                    {p.icon}
                    {q > 1 && (
                      <span className="absolute -top-1 -right-1 rounded-full bg-kart-green px-1.5 text-[11px] font-bold text-white">{q}</span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {!local && <CouponBox applied={coupon} onApply={setCoupon} totals={t} />}

          <div className="rounded-2xl bg-white p-3.5 text-sm">
            <h3 className="mb-2 text-base font-bold">{tr("Bill details")}</h3>
            <Row label={tr("Items total")}>
              {t.saved > 0 && <s className="mr-1 text-kart-muted">{rupee(t.mrpTotal)}</s>}
              {rupee(t.subtotal)}
            </Row>
            {!pickup && <Row label={tr("Delivery charge")}>
              {t.delivery ? (
                rupee(t.delivery)
              ) : (
                <span className="font-bold text-kart-green">{tr("FREE")}</span>
              )}
            </Row>}
            {discount > 0 && (
              <Row label={`${tr(applied === coupon ? "Coupon" : "Gym group price")} (${applied?.code})`}>
                <span className="font-bold text-kart-green">−{rupee(discount)}</span>
              </Row>
            )}
            <FeeRows fees={t.fees} />
            {tip > 0 && <Row label={tr("Delivery partner tip")}>{rupee(tip)}</Row>}
            <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
              <span>{tr("To pay")}</span>
              <span>{rupee(grand)}</span>
            </div>
            {t.saved + discount > 0 && (
              <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
                {tr("You save {amount} on this order", { amount: rupee(t.saved + discount) })}
              </p>
            )}
          </div>

          {blocker && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">{blocker}</p>}
          {stockIssues.length > 0 && (
            <div className="rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
              {stockIssues.map((s) => (
                <p key={s.id}>
                  {s.left
                    ? tr("Only {n} left of {name}", { n: s.left, name: tr(s.name) })
                    : tr("{name} is out of stock", { name: tr(s.name) })}
                </p>
              ))}
              <Link href="/cart" className="mt-1 inline-block underline">
                {tr("Update cart")}
              </Link>
            </div>
          )}
          {/* The error stays with the button: on phones both float over the page, wherever the shopper has scrolled to. */}
          <div className="fixed inset-x-3 bottom-3 z-40 lg:static">
            {error && (
              <p role="alert" className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700 shadow-kart-lg lg:shadow-none">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={placeOrder}
              disabled={!!blocker || stockIssues.length > 0}
              className="disabled:bg-[#A9C9B6] flex w-full items-center justify-between rounded-xl bg-kart-green px-4 py-3.5 text-base font-bold text-white shadow-kart-lg hover:bg-kart-green-dark lg:shadow-none"
            >
              <span className="text-left text-xs font-semibold opacity-90">
                {pickup ? tr("Collect from the store") : address ? tr("Deliver to {label}", { label: tr(address.label) }) : tr("Add address to continue")}
                <span className="block text-[11px] opacity-80">{tr(describePayment(payment, pickup))}</span>
              </span>
              <span>{payLabel} ›</span>
            </button>
          </div>
          {!local && coupon && couponError(coupon, t) && (
            <p className="text-center text-xs text-kart-muted">{tr("Coupon {code} no longer applies and won't be used.", { code: coupon.code })}</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between py-1 text-kart-muted">
      <span>{label}</span>
      <span className="text-kart-ink">{children}</span>
    </div>
  );
}

function Processing({ payment, grand }: { payment: PaymentChoice; grand: number }) {
  const t = useT();
  const msg =
    payment.kind === "upi"
      ? "Approve the payment request in your UPI app"
      : payment.kind === "online"
        ? "Opening the payment page"
      : payment.kind === "card"
        ? "Verifying with your bank (OTP)"
        : payment.kind === "netbanking"
          ? "Redirecting to your bank"
          : payment.kind === "wallet"
            ? "Confirming with your wallet"
            : "Confirming your order";
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-50 grid place-content-center bg-white p-6 text-center">
      <div className="mx-auto h-14 w-14 animate-spin rounded-full border-4 border-kart-mint border-t-kart-green" />
      <h1 className="mt-5 text-xl font-extrabold">
        {payment.kind === "cod" || payment.kind === "khata" ? t("Placing your order") : t("Processing {amount}", { amount: rupee(grand) })}
      </h1>
      <p className="mt-1 text-kart-muted">
        {t(msg)}. {t("Please don't close this page.")}
      </p>
    </div>
  );
}

function EmptyCart() {
  const t = useT();
  return (
    <div className="py-20 text-center">
      <div className="text-6xl">🛒</div>
      <h1 className="mt-3 text-xl font-extrabold">{t("Your cart is empty")}</h1>
      <p className="mt-1 text-kart-muted">{t("Add something to check out.")}</p>
      <Link href="/" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
        {t("Start shopping")}
      </Link>
    </div>
  );
}

function LoginPrompt() {
  const openLogin = useUser((s) => s.setLoginOpen);
  const t = useT();
  return (
    <div className="py-20 text-center">
      <div className="text-6xl">🔐</div>
      <h1 className="mt-3 text-xl font-extrabold">{t("Log in to place your order")}</h1>
      <p className="mt-1 text-kart-muted">{t("Your cart is saved.")}</p>
      <button
        type="button"
        onClick={() => openLogin(true)}
        className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
      >
        {t("Log in with phone")}
      </button>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="mx-auto mt-5 max-w-6xl animate-pulse" aria-busy="true">
      <div className="mb-4 h-8 w-40 rounded-lg bg-kart-offwhite" />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-4">
          <div className="h-40 rounded-3xl bg-kart-offwhite" />
          <div className="h-40 rounded-3xl bg-kart-offwhite" />
          <div className="h-64 rounded-3xl bg-kart-offwhite" />
        </div>
        <div className="h-96 rounded-3xl bg-kart-offwhite" />
      </div>
    </div>
  );
}
