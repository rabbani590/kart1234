"use client";

import { useEffect } from "react";
import { hydrateAccount } from "@/lib/store/account";

// Loads saved addresses, payment methods and profile from localStorage after mount.
export function AccountHydrator() {
  useEffect(hydrateAccount, []);
  return null;
}
