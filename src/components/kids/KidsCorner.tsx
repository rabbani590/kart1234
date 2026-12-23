"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BoxCard } from "@/components/boxes/BoxCard";
import { useAllBoxes } from "@/components/boxes/useBoxes";
import { useProducts } from "@/components/catalog/LiveShop";
import { PictureCard } from "@/components/easy/PictureShop";
import { openBox } from "@/lib/boxes";
import { useLang, useT } from "@/lib/i18n";
import { useShopState } from "@/lib/store/catalog-admin";
import { say } from "@/lib/speech";

const PARTS = [
  { id: "boxes", icon: "🍱", name: "Snack boxes", tint: "from-amber-100 to-orange-50" },
  { id: "snacks", icon: "🍌", name: "Snacks", tint: "from-lime-100 to-green-50" },
  { id: "stationery", icon: "✏️", name: "Pencils and books", tint: "from-sky-100 to-indigo-50" },
] as const;

// /kids: a parent and child choose snack boxes and school things together from big pictures.
// The usual cart, login and checkout follow. Nothing about the child is asked or saved.
export function KidsCorner() {
  const t = useT();
  const telugu = useLang((s) => s.lang === "te");
  const show = useSearchParams().get("show");
  const { data, failed } = useAllBoxes();
  const shop = useShopState();
  const products = useProducts();

  if (failed || (shop === "failed" && !products.length)) return <Note icon="📶" title={t("Can't load Kids corner")} text={t("Please check your internet and open this page again.")} />;
  if (!data || shop === "loading") return <KidsLoading />;

  const byId = (id: number) => products.find((p) => p.id === id);
  const boxes = data.kids.filter((b) => openBox(b, byId));
  const lists = {
    snacks: data.kidsLists.snacks.flatMap((id) => byId(id) ?? []),
    stationery: data.kidsLists.stationery.flatMap((id) => byId(id) ?? []),
  };
  const parts = PARTS.filter((p) => (p.id === "boxes" ? boxes.length : lists[p.id].length) > 0);
  if (!parts.length) return <Note icon="🎒" title={t("Kids corner is coming soon")} text={t("We're choosing snacks and school things. Please check again soon.")} />;

  // With only one part there is nothing to choose, so it opens at once.
  const part = parts.find((p) => p.id === show) ?? (parts.length === 1 ? parts[0] : undefined);
  if (!part)
    return (
      <div className="mt-5 mb-24">
        <Intro />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {parts.map((p, i) => (
            <Link
              key={p.id}
              href={`/kids?show=${p.id}`}
              onClick={() => say(t(p.name), telugu ? "te-IN" : "en-IN")}
              className={`flex flex-col items-center rounded-3xl border-2 border-kart-line bg-white p-3 text-center hover:border-kart-green active:bg-kart-mint ${i === 0 && parts.length === 3 ? "max-sm:col-span-2" : ""}`}
            >
              <span className={`grid w-full place-items-center rounded-2xl bg-gradient-to-br ${p.tint} py-7 text-[84px] leading-none sm:py-10 sm:text-[104px]`} aria-hidden>{p.icon}</span>
              <span className="mt-2 text-xl leading-tight font-extrabold">{t(p.name)}</span>
            </Link>
          ))}
        </div>
      </div>
    );

  return (
    <div className="mt-5 mb-24">
      {parts.length === 1 ? <Intro /> : (
        <Link href="/kids" className="inline-flex items-center gap-2 rounded-2xl bg-kart-offwhite px-4 py-3 text-lg font-bold hover:bg-kart-mint">
          <span className="text-2xl" aria-hidden>⬅️</span> {t("Kids corner")}
        </Link>
      )}
      <h2 className="mt-3 flex items-center gap-2 text-2xl font-extrabold"><span className="text-4xl" aria-hidden>{part.icon}</span> {t(part.name)}</h2>
      <p className="text-[15px] text-kart-muted">🔊 {t("Tap a picture to hear its name and price.")}</p>
      {part.id === "boxes" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{boxes.map((b) => <BoxCard key={b.id} box={b} />)}</div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{lists[part.id].map((p) => <PictureCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}

function Intro() {
  const t = useT();
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-pink-100 to-amber-50 p-4">
      <span className="text-5xl" aria-hidden>🎒</span>
      <div>
        <h1 className="text-xl font-extrabold sm:text-2xl">{t("Kids corner")}</h1>
        <p className="text-[15px] text-kart-muted">{t("Choose together with your child. A grown-up places the order.")}</p>
      </div>
    </div>
  );
}

function Note({ icon, title, text }: { icon: string; title: string; text: string }) {
  const t = useT();
  return (
    <div className="mt-5 mb-24">
      <Intro />
      <div role="status" className="mt-4 rounded-3xl border border-kart-line bg-white p-8 text-center">
        <p className="text-6xl" aria-hidden>{icon}</p>
        <p className="mt-3 text-xl font-extrabold">{title}</p>
        <p className="mt-1 text-[15px] text-kart-muted">{text}</p>
        <Link href="/pictures" className="mt-4 inline-block rounded-2xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">{t("Shop by pictures")}</Link>
      </div>
    </div>
  );
}

/** Also what the page shows before the address is read, so it is never blank. */
export function KidsLoading() {
  const t = useT();
  return (
    <div className="mt-5 mb-24">
      <Intro />
      <div role="status" aria-label={t("Loading")} className="mt-4 h-56 animate-pulse rounded-3xl bg-kart-offwhite" />
    </div>
  );
}
