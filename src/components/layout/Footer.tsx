import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { T } from "@/components/i18n/T";

const columns = [
  { title: "Company", links: [["About", "/about"], ["Help & FAQs", "/help"], ["Offers", "/offers"], ["Sell or deliver with us", "/partner"]] },
  { title: "Help", links: [["FAQs", "/help"], ["Contact us", "/help#contact"], ["Pakkinti Wallet", "/wallet"], ["Wishlist", "/wishlist"], ["Notifications", "/notifications"], ["My orders", "/account/orders"]] },
  { title: "Only at Pakkinti Basket", links: [["Local shops", "/shops"], ["Order by voice", "/voice"], ["Festivals", "/festivals"], ["Farm fresh", "/farm-fresh"], ["Pooja items", "/pooja"], ["Mandi prices", "/mandi"], ["Meal planner", "/meal-planner"], ["Monthly ration", "/monthly-ration"], ["Recipes", "/recipes"], ["Shop from your list", "/scan-list"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"], ["Refunds", "/refunds"], ["Delivery policy", "/delivery-policy"], ["Delete account", "/delete-account"]] },
];

export function Footer() {
  return (
    <footer className="mt-14 bg-kart-green-deep pt-10 pb-40 text-[#D9F2E3] md:pb-7">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-6 px-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Logo inverted />
          <p className="mt-2.5 max-w-xs text-sm">
            <T>Groceries and daily essentials delivered in minutes. Fresh, fast and fairly priced.</T>
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="mb-2.5 text-[15px] font-bold text-white"><T>{col.title}</T></h3>
            {col.links.map(([label, href]) => {
              const Go = href === "/partner" ? "a" : Link; // the Partner app is not one of the website's own pages
              return (
                <Go key={label} href={href} className="mb-1.5 block text-sm text-[#BFE6CF] hover:text-white">
                  <T>{label}</T>
                </Go>
              );
            })}
          </div>
        ))}
      </div>
    </footer>
  );
}
