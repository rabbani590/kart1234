"use client";

import Link from "next/link";
import { AddToCart } from "@/components/ui/AddToCart";
import { getMissedItems, productById } from "@/lib/api";
import { computeTotals, FREE_DELIVERY_ABOVE, useCart } from "@/lib/store/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { FeeRows, useOrderBlocker } from "@/components/store/StoreStatus";
import { useStoreNow } from "@/lib/store/store-settings";
import { SwapIdeas } from "@/components/diet/SwapIdeas";
import { SaveAsRegular } from "@/components/easy/SaveAsRegular";
import { itemHref } from "@/lib/shops";
import { useLocation } from "@/lib/store/location";
import { TogetherHint } from "@/components/together/TogetherBox";
import { useMyTogether } from "@/lib/store/together";
import { useCartShop } from "@/lib/store/shops";
import { SendToLunch } from "@/components/lunch/SendToLunch";
import { useCartLunch } from "@/lib/store/lunch";

// Cart body shared by the desktop drawer and the mobile /cart page.
export function CartContents({ onNavigate }: { onNavigate?: () => void }) {
  const items = useCart((s) => s.items);
  const tr = useT();
  const unit = useUnit();
  const { fees } = useStoreNow();
  const blocker = useOrderBlocker();
  const minutes = useLocation((s) => s.area.etaMinutes);
  const local = useCartShop();
  const lunch = useCartLunch();
  const { group } = useMyTogether();
  const t = computeTotals(items, fees);

  if (!t.count) {
    return (
      <div className="px-5 py-12 text-center text-kart-muted">
        <div className="text-6xl">🛒</div>
        <b className="mt-2 mb-1 block text-lg text-kart-ink">{tr("Your cart is empty")}</b>
        {tr("Add fresh groceries to get started.")}
        <div>
          <Link
            href="/"
            onClick={onNavigate}
            className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
          >
            {tr("Start shopping")}
          </Link>
        </div>
      </div>
    );
  }

  const progress = Math.min(100, Math.round((t.subtotal / FREE_DELIVERY_ABOVE) * 100));

  return (
    <div className="flex flex-col gap-3">
      {blocker && <p className="rounded-2xl bg-red-50 p-3.5 text-sm font-semibold text-red-700">{blocker}</p>}
      {local?.shop && (
        <Link href={`/shops/${local.id}`} onClick={onNavigate} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 hover:bg-kart-mint">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kart-mint text-2xl">{local.shop.icon}</span>
          <span className="min-w-0 flex-1">
            <b className="block truncate">{local.shop.name}</b>
            <span className="text-[13px] font-semibold text-kart-green">+ {tr("Add more items")}</span>
          </span>
          <span aria-hidden className="text-xl text-kart-green">›</span>
        </Link>
      )}

      <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-kart-mint text-2xl">⏱</span>
        <div>
          <b className="block">{tr("Delivery in {n} minutes", { n: local ? (local.reach?.etaMinutes ?? local.shop?.etaMinutes ?? 30) : minutes })}</b>
          <span className="text-[13px] text-kart-muted">
            {tr(t.count > 1 ? "Shipment of {n} items" : "Shipment of {n} item", { n: t.count })}
          </span>
        </div>
      </div>

      {!local && <div className="rounded-2xl bg-white p-3.5">
        {t.toFreeDelivery > 0 ? (
          <p className="text-sm">
            {tr("Add {amount} more for free delivery", { amount: rupee(t.toFreeDelivery) })}
          </p>
        ) : (
          <p className="text-sm font-semibold text-kart-green">{tr("You unlocked free delivery")} 🎉</p>
        )}
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-kart-mint">
          <div className="h-full rounded-full bg-kart-green transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>}

      {!local && (t.delivery > 0 || (group?.open && !group.myOrderId)) && <TogetherHint group={group?.myOrderId ? null : group} onNavigate={onNavigate} />}

      <div className="rounded-2xl bg-white px-3.5">
        {Object.entries(items).map(([id, q]) => {
          const p = productById(Number(id));
          if (!p) return null;
          return (
            <div key={id} className="flex items-center gap-3 border-b border-kart-line py-2.5 last:border-0">
              <Link
                href={itemHref(p)}
                onClick={onNavigate}
                className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-3xl"
              >
                {p.icon}
              </Link>
              <div className="min-w-0 flex-1 text-sm">
                <p className="line-clamp-2 leading-snug">{tr(p.name)}</p>
                <small className="block text-kart-muted">{unit(p.unit)}</small>
                <b>{rupee(p.price * q)}</b>
              </div>
              <AddToCart id={p.id} />
            </div>
          );
        })}
      </div>

      {!local && (
        <>
          <SwapIdeas products={Object.keys(items).flatMap((id) => productById(Number(id)) ?? [])} className="rounded-2xl bg-white p-3.5" />
          <SaveAsRegular items={items} onNavigate={onNavigate} />
          <MissedSomething items={items} />
        </>
      )}

      {/* In a group lunch the delivery and fees are shared, so this bill would be wrong. */}
      {!lunch && <div className="rounded-2xl bg-white p-3.5 text-sm">
        <h3 className="mb-2 text-base font-bold">{tr("Bill details")}</h3>
        <Row label={tr("Items total")}>
          {t.saved > 0 && <s className="mr-1 text-kart-muted">{rupee(t.mrpTotal)}</s>}
          {rupee(t.subtotal)}
        </Row>
        <Row label={tr("Delivery charge")}>
          {t.delivery ? rupee(t.delivery) : <span className="font-bold text-kart-green">{tr("FREE")}</span>}
        </Row>
        <FeeRows fees={t.fees} />
        <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
          <span>{tr("Grand total")}</span>
          <span>{rupee(t.grand)}</span>
        </div>
        {t.saved > 0 && (
          <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
            {tr("You save {amount} on this order", { amount: rupee(t.saved) })}
          </p>
        )}
      </div>}

      <div className="rounded-2xl bg-white p-3.5 text-[13px] text-kart-muted">
        <b className="block text-kart-ink">{tr("Cancellation policy")}</b>
        {tr("Orders cannot be cancelled once packed for delivery. Refunds apply for unexpected delays.")}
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

export function CheckoutButton() {
  const items = useCart((s) => s.items);
  const setOpen = useCart((s) => s.setOpen);
  const tr = useT();
  const { fees } = useStoreNow();
  const t = computeTotals(items, fees);
  const lunch = useCartLunch();
  if (lunch) return <SendToLunch lunch={lunch} />;
  return (
    <Link
      href="/checkout"
      onClick={() => setOpen(false)}
      aria-disabled={!t.count}
      className={`flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-base font-bold text-white ${
        t.count ? "bg-kart-green hover:bg-kart-green-dark" : "pointer-events-none bg-[#A9C9B6]"
      }`}
    >
      <span>{rupee(t.grand)}</span>
      <span>{tr("Proceed to checkout")} ›</span>
    </Link>
  );
}

// "You might have missed": cheap everyday items not yet in the cart.
function MissedSomething({ items }: { items: Record<number, number> }) {
  const tr = useT();
  const unit = useUnit();
  const list = getMissedItems(Object.keys(items).map(Number));
  if (!list.length) return null;
  return (
    <div className="rounded-2xl bg-white p-3.5">
      <h3 className="mb-2.5 text-base font-bold">{tr("You might have missed")}</h3>
      <div className="no-scrollbar -mx-3.5 flex gap-2.5 overflow-x-auto px-3.5">
        {list.map((p) => (
          <div key={p.id} className="flex w-36 shrink-0 flex-col rounded-xl border border-kart-line p-2">
            <span className="grid aspect-square place-items-center rounded-lg bg-kart-offwhite text-4xl">{p.icon}</span>
            <p className="mt-1.5 line-clamp-2 min-h-8 text-xs font-semibold">{tr(p.name)}</p>
            <p className="text-[11px] text-kart-muted">{unit(p.unit)}</p>
            <div className="mt-auto flex items-end justify-between gap-1 pt-1.5">
              <div className="text-sm leading-tight">
                <b className="block">{rupee(p.price)}</b>
                {p.mrp > p.price && <s className="text-xs text-kart-muted">{rupee(p.mrp)}</s>}
              </div>
              <AddToCart id={p.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
