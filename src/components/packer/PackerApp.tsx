"use client";

import { LogoMark } from "@/components/layout/Logo";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useStaff } from "@/lib/store/staff";
import { useStoreOrdersSync } from "@/lib/store-sync";
import { useOrdersHydrated } from "@/lib/store/orders";
import { PackerLogin } from "./PackerLogin";
import { PackerQueue } from "./PackerQueue";
import { PickOrder } from "./PickOrder";

const subscribeStaff = (cb: () => void) => useStaff.persist.onFinishHydration(cb);
const staffLoaded = () => useStaff.persist.hasHydrated();

// In-store packer screen. Drawn as a full-screen layer over the shop's header and
// tab bar so the root layout stays untouched. Built for tablets and phones.
export function PackerApp() {
  const ready = useSyncExternalStore(subscribeStaff, staffLoaded, () => false);
  const ordersReady = useOrdersHydrated();
  const staff = useStaff((s) => s.staff);
  useStoreOrdersSync(!!staff); // every customer's orders, from the server
  const signOut = useStaff((s) => s.signOut);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    void useStaff.persist.rehydrate();
  }, []);

  return (
    <div className="fixed inset-0 z-[65] overflow-y-auto bg-kart-offwhite text-kart-ink">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-kart-green-deep px-4 py-3 text-white">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-kart-lime text-lg font-black text-kart-green-deep">
          <LogoMark bars="stroke-kart-lime" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <b className="block">Pakkinti Basket Store · Packer</b>
          <span className="text-xs opacity-80">Vuyyuru dark store</span>
        </div>
        {staff ? (
          <>
            <span className="hidden text-sm sm:inline">
              {staff.name} · {staff.id}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpenId(null);
                signOut();
              }}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
            >
              Sign out
            </button>
          </>
        ) : (
          <Link href="/" className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20">
            Shop
          </Link>
        )}
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 pt-4 pb-28">
        {!ready || !ordersReady ? (
          <div className="mt-6 h-64 animate-pulse rounded-3xl bg-white" />
        ) : !staff ? (
          <PackerLogin />
        ) : openId ? (
          <PickOrder id={openId} staff={staff} onBack={() => setOpenId(null)} />
        ) : (
          <PackerQueue staff={staff} onOpen={setOpenId} />
        )}
      </div>
    </div>
  );
}
