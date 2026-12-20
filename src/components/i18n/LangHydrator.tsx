"use client";

import { useEffect } from "react";
import { useLang } from "@/lib/i18n/store";

// Loads the saved language after the first render and keeps <html lang> in step.
export function LangHydrator() {
  const lang = useLang((s) => s.lang);
  useEffect(() => {
    void useLang.persist.rehydrate();
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}
