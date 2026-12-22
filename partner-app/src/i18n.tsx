// English and Telugu for riders and the login screen. Keys are the English text; a missing
// key shows English. The store side is English only, like the admin page.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { plain } from "./storage";
import { te } from "./te";

export type Lang = "en" | "te";
const KEY = "kart-partner-lang";
const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });
export const useLang = () => useContext(LangContext);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>("en");
  useEffect(() => {
    void plain.get(KEY).then((l) => l === "te" && set("te"));
  }, []);
  const setLang = useCallback((l: Lang) => {
    set(l);
    void plain.set(KEY, l);
  }, []);
  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

/** t("Collect {amount}", { amount: "₹50" }) */
export function useT() {
  const { lang } = useLang();
  return useCallback(
    (text: string, vars: Record<string, string | number> = {}) => {
      const s = (lang === "te" && te[text]) || text;
      return s.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all));
    },
    [lang],
  );
}
