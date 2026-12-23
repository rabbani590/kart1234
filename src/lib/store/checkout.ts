"use client";

// Checkout state: which saved address to deliver to, and detailed receipts for the
// order-placed page. Addresses themselves live in useAccount; tracking lives in useOrders.
import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCart } from "@/lib/store/cart";
import { hydrateAccount, useAccount } from "@/lib/store/account";
import { useUser } from "@/lib/store/user";
import type { OrderSlot } from "@/lib/delivery-slot";
import type { Fee, PickupPlace } from "@/lib/orders";
import type { Address } from "@/lib/types";

export type DeliveryAddress = Address;

export type DeliverySlot = { kind: "instant" } | ({ kind: "scheduled" } & OrderSlot);

export type PlacedOrder = {
  id: string;
  placedAt: string; // ISO
  items: { id: number; name: string; unit: string; icon: string; price: number; qty: number }[];
  address?: DeliveryAddress; // left out when the customer collects it
  pickup?: PickupPlace;
  shop?: { name: string; etaMinutes: number }; // a local shop's order
  slot: DeliverySlot;
  etaMinutes?: number; // left out on orders from before it was kept
  payment: string; // human readable, e.g. "UPI · Google Pay"
  paymentKind: string;
  paid: boolean; // false for cash on delivery
  coupon?: string;
  bill: {
    subtotal: number;
    delivery: number;
    handling: number;
    fees?: Fee[]; // left out on orders from before it was kept
    discount: number;
    tip: number;
    grand: number;
    saved: number;
  };
};

type CheckoutState = {
  selectedAddressId: string | null;
  orders: Record<string, PlacedOrder>;
  selectAddress: (id: string | null) => void;
  recordOrder: (o: PlacedOrder) => void;
};

export const useCheckout = create<CheckoutState>()(
  persist(
    (set) => ({
      selectedAddressId: null,
      orders: {},
      selectAddress: (selectedAddressId) => set({ selectedAddressId }),
      recordOrder: (o) => set((s) => ({ orders: { ...s.orders, [o.id]: o } })),
    }),
    { name: "kart-checkout" },
  ),
);

function subscribeAll(cb: () => void) {
  const offs = [
    useCart.persist.onFinishHydration(cb),
    useUser.persist.onFinishHydration(cb),
    useAccount.subscribe(cb),
  ];
  return () => offs.forEach((off) => off());
}

const allReady = () =>
  useCart.persist.hasHydrated() &&
  useUser.persist.hasHydrated() &&
  useAccount.getState().hydrated &&
  useCheckout.persist.hasHydrated();

// True once the saved cart, login, addresses and this store have loaded on the client.
// Server render and the first client render both see false, so markup matches.
export function useStoresReady() {
  useEffect(() => {
    hydrateAccount();
    if (!useUser.persist.hasHydrated()) void useUser.persist.rehydrate();
  }, []);
  return useSyncExternalStore(subscribeAll, allReady, () => false);
}

const subscribeNoop = () => () => {};

// True after hydration on the client (for pages that only need useCheckout).
export function useMounted() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

export { formatAddress } from "@/lib/store/account";
