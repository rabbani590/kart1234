import { Suspense } from "react";
import { AccountNav, AccountNavFallback } from "@/components/account/AccountNav";
import { AccountHydrator } from "@/components/account/AccountHydrator";

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="mt-5 grid gap-5 md:grid-cols-[230px_1fr] md:items-start">
      <aside className="md:sticky md:top-24 md:rounded-3xl md:border md:border-kart-line md:p-3">
        <Suspense fallback={<AccountNavFallback />}>
          <AccountNav />
        </Suspense>
      </aside>
      <section className="min-w-0">{children}</section>
      <AccountHydrator />
    </div>
  );
}
