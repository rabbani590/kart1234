"use client";

import { useT, useUnit } from "@/lib/i18n";
import type { Vars } from "@/lib/i18n/translate";

/**
 * Translatable text that server components can render too.
 * <T>Add to cart</T>   <T vars={{ n: 3 }}>{"{n} items"}</T>   <T unit>{p.unit}</T>
 */
export function T({ children, vars, unit = false }: { children: string; vars?: Vars; unit?: boolean }) {
  const t = useT();
  const u = useUnit();
  return <>{unit ? u(children) : t(children, vars)}</>;
}
