"use client";

import { useCallback } from "react";
import { useLang } from "@/lib/i18n/store";
import { translate, translateUnit, type Vars } from "@/lib/i18n/translate";

export { useLang } from "@/lib/i18n/store";
export type { Lang } from "@/lib/i18n/store";

/** t("Add to cart"), t("{n} items", { n: 3 }) */
export function useT() {
  const lang = useLang((s) => s.lang);
  return useCallback((en: string, vars?: Vars) => translate(lang, en, vars), [lang]);
}

/** unit("6 pcs") → "6 ముక్కలు" in Telugu */
export function useUnit() {
  const lang = useLang((s) => s.lang);
  return useCallback((u: string) => translateUnit(lang, u), [lang]);
}
