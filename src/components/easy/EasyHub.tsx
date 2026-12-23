"use client";

import Link from "next/link";
import { LiteSwitch } from "@/components/easy/LiteMode";
import { useStorePhones } from "@/components/easy/CallStore";
import { useT } from "@/lib/i18n";

const FEATURES: [href: string, icon: string, title: string, text: string][] = [
  ["/regular-list", "🗒️", "My regular list", "Save your monthly groceries once. Next month, add them all in one tap."],
  ["/daily", "🥛", "Daily deliveries", "Milk and eggs every morning, or a tiffin every day. Pay each day at the door."],
  ["/monthly-ration", "🧺", "Monthly ration", "A month's groceries for 2, 4 or 6 people, within your budget."],
  ["/running-low", "⏰", "Running low?", "We tell you before the things you buy regularly finish at home."],
  ["/", "🔁", "Same as last week?", "On the home screen: your last order again, in one tap."],
  ["/pictures", "🖼️", "Shop by pictures", "Big pictures, few words. Tap a picture to hear its name and price."],
  ["/kids", "🎒", "Kids corner", "Snack boxes and school things in big pictures. Choose together with your child."],
  ["/for-parents", "👵", "Order for your parents", "Order from another city. We deliver to their house and call them first."],
  ["/voice", "🎙️", "Order by voice", "Say what you need in Telugu or English."],
];

// /easy: every "easy to use" feature in one place, with big tiles.
export function EasyHub() {
  const t = useT();
  const { phone, tel } = useStorePhones();
  return (
    <div className="mx-auto mt-5 mb-24 max-w-3xl">
      <div className="rounded-3xl bg-gradient-to-br from-kart-mint to-lime-50 p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🌟 {t("Shopping made easy")}</h1>
        <p className="mt-1 text-[15px] text-kart-muted">{t("Simple ways to shop for elders and first-time phone shoppers.")}</p>
      </div>

      <div className="mt-4 grid gap-2.5">
        {FEATURES.map(([href, icon, title, text]) => (
          <Link key={title} href={href} className="flex items-center gap-4 rounded-2xl border-2 border-kart-line bg-white p-4 hover:border-kart-green active:bg-kart-mint">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-kart-offwhite text-4xl" aria-hidden>{icon}</span>
            <span>
              <b className="block text-lg">{t(title)}</b>
              <span className="text-[15px] text-kart-muted">{t(text)}</span>
            </span>
          </Link>
        ))}
        {phone && <a href={tel} className="flex items-center gap-4 rounded-2xl border-2 border-kart-green bg-kart-mint p-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-kart-green text-4xl text-white" aria-hidden>📞</span>
          <span>
            <b className="block text-lg">{t("Call the store")}</b>
            <span className="text-[15px] text-kart-muted">
              {t("Talk to a real person at our Vuyyuru shop.")} {phone}
            </span>
          </span>
        </a>}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-kart-line bg-white">
        <LiteSwitch />
      </div>
      <p className="mt-2 px-1 text-sm text-kart-muted">
        {t("Pages you open are saved on your phone, so they open even when the signal drops.")}
      </p>
    </div>
  );
}
