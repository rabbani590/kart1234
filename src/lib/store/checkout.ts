"use client";

// Checkout state: delivery addresses and placed-order receipts.
// Kept separate from the account and order-tracking stores so checkout works on its own;
// once those land, addresses can move to useAccount and receipts to useOrders.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCart } from "@/lib/store/cart";

export type DeliveryAddress = {
  id: string;
  label: "Home" | "Work" | "Other";
  name: string;
  phone: string;
  line1: string; // house / flat / floor
  area: string; // street / locality
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
};

export type DeliverySlot = { kind: "instant" } | { kind: "scheduled"; day: string; window: string };

export type PlacedOrder = {
  id: string;
  placedAt: string; // ISO
  items: { id: number; name: string; unit: string; icon: string; price: number; qty: number }[];
  address: DeliveryAddress;
  slot: DeliverySlot;
  payment: string; // human readable, e.g. "UPI · Google Pay"
  paymentKind: string;
  paid: boolean; // false for cash on delivery
  coupon?: string;
  bill: {
    subtotal: number;
    delivery: number;
    handling: number;
    discount: number;
    tip: number;
    grand: number;
    saved: number;
  };
};

type CheckoutState = {
  addresses: DeliveryAddress[];
  selectedAddressId: string | null;
  orders: Record<string, PlacedOrder>;
  saveAddress: (a: DeliveryAddress) => void;
  removeAddress: (id: string) => void;
  selectAddress: (id: string) => void;
  recordOrder: (o: PlacedOrder) => void;
};

export const useCheckout = create<CheckoutState>()(
  persist(
    (set) => ({
      addresses: [],
      selectedAddressId: null,
      orders: {},
      saveAddress: (a) =>
        set((s) => {
          const exists = s.addresses.some((x) => x.id === a.id);
          return {
            addresses: exists ? s.addresses.map((x) => (x.id === a.id ? a : x)) : [...s.addresses, a],
            selectedAddressId: a.id,
          };
        }),
      removeAddress: (id) =>
        set((s) => {
          const addresses = s.addresses.filter((x) => x.id !== id);
          return {
            addresses,
            selectedAddressId: s.selectedAddressId === id ? (addresses[0]?.id ?? null) : s.selectedAddressId,
          };
        }),
      selectAddress: (id) => set({ selectedAddressId: id }),
      recordOrder: (o) => set((s) => ({ orders: { ...s.orders, [o.id]: o } })),
    }),
    { name: "kart-checkout" },
  ),
);

const subscribeCart = (cb: () => void) => useCart.persist.onFinishHydration(cb);

// True once the saved cart (and this store) have loaded on the client.
// Server render and the first client render both see false, so markup matches.
export function useStoresReady() {
  return useSyncExternalStore(
    subscribeCart,
    () => useCart.persist.hasHydrated() && useCheckout.persist.hasHydrated(),
    () => false,
  );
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

export const formatAddress = (a: DeliveryAddress) =>
  [a.line1, a.area, a.landmark, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join(", ");

export function newOrderId() {
  return "KRT" + Math.floor(100000 + Math.random() * 900000);
}
