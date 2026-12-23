"use client";

import { usePathname } from "next/navigation";

// Pages with a task to finish (or a chat) have no footer on phones: it would only be in the way.
const NO_FOOTER = ["/cart", "/checkout", "/order/", "/pay/", "/assistant", "/account"];

export function HideFooter({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return <div className={NO_FOOTER.some((p) => path.startsWith(p)) ? "hidden md:block" : undefined}>{children}</div>;
}
