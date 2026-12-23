import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { HideFooter } from "@/components/layout/HideFooter";
import { T } from "@/components/i18n/T";

const columns = [
  { title: "Company", links: [["About", "/about"], ["Offers", "/offers"], ["Sell or deliver with us", "/partner"]] },
  { title: "Help", links: [["Help & FAQs", "/help"], ["Contact us", "/help#contact"], ["My orders", "/account/orders"], ["Pakkinti Wallet", "/wallet"], ["Wishlist", "/wishlist"], ["Notifications", "/notifications"]] },
  { title: "Only at Pakkinti Basket", links: [["Local shops", "/shops"], ["Order by voice", "/voice"], ["Festivals", "/festivals"], ["Farm fresh", "/farm-fresh"], ["Pooja items", "/pooja"], ["Kids corner", "/kids"], ["Mandi prices", "/mandi"], ["Meal planner", "/meal-planner"], ["Monthly ration", "/monthly-ration"], ["Recipes", "/recipes"], ["Shop from your list", "/scan-list"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"], ["Refunds", "/refunds"], ["Delivery policy", "/delivery-policy"], ["Delete account", "/delete-account"]] },
];

function Links({ links, className }: { links: string[][]; className: string }) {
  return links.map(([label, href]) => {
    const Go = href === "/partner" ? "a" : Link; // the Partner app is not one of the website's own pages
    return (
      <Go key={label} href={href} className={`block text-sm text-[#BFE6CF] hover:text-white ${className}`}>
        <T>{label}</T>
      </Go>
    );
  });
}

export function Footer() {
  return (
    <HideFooter>
      <footer className="mt-14 bg-kart-green-deep pt-8 pb-36 text-[#D9F2E3] md:pt-10 md:pb-7">
        <div className="mx-auto max-w-[1240px] gap-6 px-4 md:grid md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <div className="mb-4 md:mb-0">
            <Logo inverted />
            <p className="mt-2.5 max-w-xs text-sm">
              <T>Groceries and daily essentials delivered in minutes. Fresh, fast and fairly priced.</T>
            </p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              {/* Phones: one line per group that opens on a tap, so the footer isn't longer than the page. */}
              <details className="group border-t border-white/15 md:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 font-bold text-white [&::-webkit-details-marker]:hidden">
                  <T>{col.title}</T>
                  <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="grid grid-cols-2 gap-x-4 pb-3">
                  <Links links={col.links} className="py-2" />
                </div>
              </details>
              <div className="hidden md:block">
                <h3 className="mb-2.5 text-[15px] font-bold text-white"><T>{col.title}</T></h3>
                <Links links={col.links} className="mb-1.5" />
              </div>
            </div>
          ))}
        </div>
      </footer>
    </HideFooter>
  );
}
