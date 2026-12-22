"use client";

import { useLang } from "@/lib/i18n";
import { useKhata, useKhataHydrated } from "@/lib/store/khata";
import { useUser } from "@/lib/store/user";

/** The shopper's khata: status, dues and how much is left this month. */
export function useKhataNow() {
  const ready = useKhataHydrated();
  const k = useKhata();
  const loggedIn = useUser((s) => !!s.user);
  const lang = useLang((s) => s.lang);
  const dueByLabel = k.dueBy
    ? new Date(k.dueBy + 5.5 * 3_600_000).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "UTC" })
    : "";
  return { ready, loggedIn, ...k, dueByLabel };
}
