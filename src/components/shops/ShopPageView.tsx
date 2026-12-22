"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { BackButton } from "@/components/layout/BackButton";
import { ShopStatus } from "@/components/shops/ShopCard";
import { shopClosedText } from "@/components/store/StoreStatus";
import { Pic } from "@/components/ui/Pic";
import { AddToCart } from "@/components/ui/AddToCart";
import { LICENCE_NAME, type ShopItemView } from "@/lib/shops";
import { useLocation } from "@/lib/store/location";
import { loadShop, useShopRefresh, useShops } from "@/lib/store/shops";
import { useT, useUnit } from "@/lib/i18n";

// One local shop: its items by section, and who runs it.
export function ShopPageView({ id }: { id: string }) {
  const t = useT();
  const area = useLocation((s) => s.area);
  const page = useShops((s) => s.pages[id]);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  useShopRefresh(id, area.id);
  useEffect(() => {
    let stale = false;
    void loadShop(id, area.id).then((p) => !stale && setFailed(!p));
    return () => {
      stale = true;
    };
  }, [id, area.id]);

  if (page?.gone || (!page && failed)) {
    return (
      <div className="py-16 text-center">
        <div className="text-6xl" aria-hidden>🏪</div>
        <h1 className="mt-3 text-xl font-extrabold">{t("This shop is not on Pakkinti Basket right now.")}</h1>
        <Link href="/shops" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
          {t("See all shops")}
        </Link>
      </div>
    );
  }
  if (!page) return <div className="mt-5 min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" aria-busy="true" />;

  const { shop } = page;
  const reach = page.reach[area.id];
  const text = q.trim().toLowerCase();
  const items = text ? page.items.filter((p) => [p.name, p.subcategory, t(p.name), t(p.subcategory)].some((f) => f.toLowerCase().includes(text))) : page.items;
  const sections = page.sections.map((name) => ({ name, items: items.filter((p) => p.subcategory === name) })).filter((s) => s.items.length);
  const problem = !shop.open
    ? t(shopClosedText(shop), { shop: shop.name, time: shop.opensAt })
    : reach && !reach.delivers
      ? t("{shop} doesn't deliver to {area}.", { shop: shop.name, area: t(area.name) })
      : reach?.paused
        ? t("Delivery to {area} is paused for now. Try again in a while.", { area: t(area.name) })
        : null;

  return (
    <div className="mt-5 pb-6">
      <header className="flex items-start gap-3 rounded-3xl bg-kart-mint p-4">
        <BackButton fallback="/shops" label="Back to shops" />
        <Pic photo={shop.logo || shop.photo} icon={shop.icon} className="size-16 rounded-2xl bg-white text-4xl shadow-kart" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl leading-tight font-extrabold sm:text-2xl">{shop.name}</h1>
          <p className="mt-0.5 text-sm"><ShopStatus shop={{ ...shop, etaMinutes: reach?.etaMinutes ?? shop.etaMinutes, paused: reach?.paused }} /></p>
          <p className="text-[13px] text-kart-muted">🕘 {shop.allDay ? t("Open all day") : t("Open {from} to {to}", { from: shop.opensAt, to: shop.closesAt })}</p>
        </div>
      </header>

      {problem && (
        <p role="status" className="mt-3 rounded-2xl bg-red-50 p-3.5 text-sm font-semibold text-red-700">
          {problem}{" "}
          {reach && !reach.delivers && shop.open && (
            <button type="button" onClick={() => useLocation.getState().setOpen(true)} className="font-bold underline">{t("Change town")}</button>
          )}
        </p>
      )}

      {page.items.length > 8 && (
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Search in this shop")}
          aria-label={t("Search in this shop")}
          className="mt-3 h-12 w-full rounded-xl border-[1.5px] border-kart-line px-4 outline-none focus:border-kart-green"
        />
      )}

      {sections.length > 1 && (
        <nav aria-label={t("Sections")} className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {sections.map((s, i) => (
            <a key={s.name} href={`#section-${i}`} className="shrink-0 rounded-full border-[1.5px] border-kart-line px-3.5 py-2 text-sm font-bold hover:border-kart-green">
              {t(s.name)}
            </a>
          ))}
        </nav>
      )}

      {sections.map((s, i) => (
        <section key={s.name} id={`section-${i}`} className="mt-5 scroll-mt-36 lg:scroll-mt-24">
          <h2 className="mb-1 text-lg font-bold">{t(s.name)} <span className="text-sm font-medium text-kart-muted">{s.items.length}</span></h2>
          <ul className="grid gap-x-6 md:grid-cols-2">
            {s.items.map((p) => <ItemRow key={p.id} p={p} />)}
          </ul>
        </section>
      ))}
      {!sections.length && <p className="py-10 text-center text-kart-muted">{t("No results for “{q}”", { q: q.trim() })}</p>}

      {shop.kind === "medical" && (
        <p className="mt-6 rounded-2xl bg-amber-50 p-3.5 text-sm text-amber-900">💊 {t("Medicines that need a doctor's prescription are not sold here. Please buy them at the shop.")}</p>
      )}

      <section className="mt-6 rounded-2xl border border-kart-line bg-white p-4 text-sm">
        <h2 className="mb-2 text-base font-bold">{t("About this shop")}</h2>
        {shop.photo && <Pic photo={shop.photo} icon="" className="mb-3 aspect-video w-full max-w-md rounded-xl" />}
        {shop.about && <p className="mb-3">{t(shop.about)}</p>}
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          <Fact label={t("Sold by")}>{shop.legalName || shop.name}</Fact>
          <Fact label={t("Address")}>{shop.address}</Fact>
          <Fact label={t("Phone")}><a href={`tel:${shop.phone.replace(/\s/g, "")}`} className="font-bold text-kart-green">{shop.phone}</a></Fact>
          {shop.licence && <Fact label={t(shop.licenceName ?? LICENCE_NAME.food)}>{shop.licence}</Fact>}
          {shop.gstin && <Fact label={t("GST number")}>{shop.gstin}</Fact>}
        </dl>
      </section>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-kart-muted">{label}</dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  );
}

function ItemRow({ p }: { p: ShopItemView }) {
  const t = useT();
  const unit = useUnit();
  return (
    <li className="flex items-center gap-3 border-b border-kart-line py-3">
      <Pic photo={p.photo} icon={p.icon} className={`${p.photo ? "size-20" : "size-16"} rounded-xl bg-kart-offwhite text-4xl`} />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-start gap-1.5 text-[15px] leading-snug font-semibold">
          {p.veg !== undefined && <VegMark veg={p.veg} />}
          <span>{t(p.name)}</span>
        </h3>
        <p className="text-[13px] text-kart-muted">{unit(p.unit)}</p>
        {p.description && <p className="line-clamp-2 text-[13px] text-kart-muted">{t(p.description)}</p>}
        <PriceBlock price={p.price} mrp={p.mrp} />
      </div>
      <AddToCart id={p.id} />
    </li>
  );
}

/** India's food marks: a green dot for vegetarian, a brown triangle for non-vegetarian. */
function VegMark({ veg }: { veg: boolean }) {
  const t = useT();
  const color = veg ? "#0a8a0a" : "#8b3a1e";
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" role="img" aria-label={t(veg ? "Vegetarian" : "Non-vegetarian")}>
      <rect x="1" y="1" width="14" height="14" fill="#fff" stroke={color} strokeWidth="1.6" />
      {veg ? <circle cx="8" cy="8" r="3.6" fill={color} /> : <path d="M8 4l4.2 7.6H3.8z" fill={color} />}
    </svg>
  );
}
