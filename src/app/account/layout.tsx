import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNav, AccountNavFallback } from "@/components/account/AccountNav";
import { AccountHydrator } from "@/components/account/AccountHydrator";
import { AccountBackBar } from "@/components/account/AccountBackBar";

// Personal pages: not for search results. The pages inside keep their own titles.
export const metadata: Metadata = { robots: { index: false } };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 md:mt-5 md:grid-cols-[230px_minmax(0,1fr)] md:items-start">
      {/* Desktop side nav. Phones use the account home list and a back bar instead. */}
      <aside className="hidden md:sticky md:top-[149px] md:block lg:top-24 md:rounded-3xl md:border md:border-kart-line md:p-3">
        <Suspense fallback={<AccountNavFallback />}>
          <AccountNav />
        </Suspense>
      </aside>
      <section className="min-w-0">
        <Suspense fallback={null}>
          <AccountBackBar />
        </Suspense>
        {children}
      </section>
      <AccountHydrator />
    </div>
  );
}
