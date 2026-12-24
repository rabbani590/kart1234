"use client";

// Keeps the wallet, family and regular list on this device in step with the account.
import { useFamily } from "@/lib/store/family";
import { useRegularList } from "@/lib/store/regular-list";
import { useUser } from "@/lib/store/user";
import { useWallet } from "@/lib/store/wallet";

const accountStores = [useWallet, useFamily, useRegularList];

/** Loads the saved copies first, so a late load can't overwrite what the server sent. */
async function hydrateAccounts() {
  await Promise.all(accountStores.map((s) => (s.persist.hasHydrated() ? null : s.persist.rehydrate())));
}

/** Fetches the wallet and family again, after an order, cancel or refund changed them. */
export async function refreshMoney() {
  await hydrateAccounts();
  await Promise.all([useWallet.getState().load(), useFamily.getState().load()]);
}

// Logged out, or someone else logged in: the next person must not see this account's data.
// A family or list made here before ever logging in is kept, and joins the account at login.
useUser.subscribe((s, prev) => {
  if (!prev.user || s.user?.phone === prev.user.phone) return;
  void hydrateAccounts().then(() => {
    useWallet.getState().reset();
    if (useFamily.getState().synced) useFamily.getState().reset();
    if (useRegularList.getState().synced) useRegularList.getState().reset();
  });
});
