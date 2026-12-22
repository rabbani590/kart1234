"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AddToCart } from "@/components/ui/AddToCart";
import { searchProducts } from "@/lib/api";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";

const HINTS = ["milk", "bread", "atta", "eggs", "chips", "paneer", "banana", "detergent"];
const TRENDING = ["milk", "eggs", "onion", "atta", "chicken", "chocolate"];
const RECENT_KEY = "kart-recent-searches";

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([s, ...readRecent().filter((x) => x !== s)].slice(0, 6)));
  } catch {}
}

// Header search with live suggestions, recent searches and a rotating hint.
export function SearchBox() {
  const router = useRouter();
  const t = useT();
  const pathname = usePathname();
  const onSearchPage = pathname === "/search";
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setHint((h) => (h + 1) % HINTS.length), 2500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // Close the dropdown whenever the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const submit = (value: string) => {
    saveRecent(value);
    setQ(value);
    setOpen(false);
    router.push(value.trim() ? `/search?q=${encodeURIComponent(value.trim())}` : "/search");
  };

  const onChange = (value: string) => {
    setQ(value);
    if (onSearchPage) router.replace(value.trim() ? `/search?q=${encodeURIComponent(value)}` : "/search");
    else setOpen(true);
  };

  useCatalogVersion(); // re-run with the admin's added and edited products
  const results = q.trim() ? searchProducts(q).slice(0, 6) : [];
  const showDrop = open && !onSearchPage;

  return (
    <form
      ref={box}
      role="search"
      className="relative order-last basis-full lg:order-none lg:min-w-0 lg:flex-1 lg:basis-auto"
      onSubmit={(e) => {
        e.preventDefault();
        submit(q);
      }}
    >
      <svg
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-kart-muted"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={q}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          setRecent(readRecent());
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        role="combobox"
        aria-label={t("Search products")}
        aria-expanded={showDrop}
        aria-controls="search-suggestions"
        autoComplete="off"
        className="peer h-12 w-full rounded-xl border border-kart-line bg-kart-offwhite pr-20 pl-12 text-base outline-none transition-colors focus:border-kart-green focus:bg-white"
      />
      <Link
        href="/voice"
        aria-label={t("Order by voice")}
        title={t("Order by voice")}
        className="absolute top-1/2 right-10 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-lg hover:bg-kart-mint"
      >
        🎙️
      </Link>
      <Link
        href="/scan-list"
        aria-label={t("Snap your shopping list")}
        title={t("Snap your shopping list")}
        className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-lg hover:bg-kart-mint"
      >
        📷
      </Link>
      {!q && (
        <span className="pointer-events-none absolute top-1/2 left-12 -translate-y-1/2 whitespace-nowrap text-base text-kart-muted" aria-hidden>
          <span className="lg:hidden xl:inline">{t("Search for")} </span>
          <span key={hint} className="inline-block animate-[kart-hint_0.4s_ease-out] font-medium">
            &ldquo;{t(HINTS[hint])}&rdquo;
          </span>
        </span>
      )}

      {showDrop && (
        <div
          id="search-suggestions"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-[70vh] overflow-auto rounded-2xl border border-kart-line bg-white p-3 shadow-kart-lg"
        >
          {!q.trim() ? (
            <>
              {recent.length > 0 && (
                <div className="mb-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-bold">{t("Recent searches")}</p>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.removeItem(RECENT_KEY);
                        } catch {}
                        setRecent([]);
                      }}
                      className="text-xs font-semibold text-kart-green"
                    >
                      {t("Clear")}
                    </button>
                  </div>
                  <Chips words={recent} icon="🕘" onPick={submit} />
                </div>
              )}
              <p className="mb-2 text-sm font-bold">{t("Trending in Vuyyuru")}</p>
              <Chips words={TRENDING} icon="📈" onPick={submit} label={t} />
            </>
          ) : results.length ? (
            <>
              <ul>
                {results.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-kart-line py-2 last:border-0">
                    <Link href={`/p/${p.slug}`} onClick={() => saveRecent(q)} className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{p.icon}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{t(p.name)}</span>
                        <span className="text-xs text-kart-muted">
                          {p.unit} · <b className="text-kart-ink">{rupee(p.price)}</b>
                        </span>
                      </span>
                    </Link>
                    <AddToCart id={p.id} />
                  </li>
                ))}
              </ul>
              <button type="submit" className="mt-2 w-full rounded-xl bg-kart-mint py-2.5 text-sm font-bold text-kart-green-dark">
                {t("See all results for “{q}”", { q: q.trim() })}
              </button>
            </>
          ) : (
            <p className="py-4 text-center text-sm text-kart-muted">{t("No matches for “{q}”. Try “milk” or “rice”.", { q: q.trim() })}</p>
          )}
        </div>
      )}
    </form>
  );
}

function Chips({ words, icon, onPick, label = (w) => w }: { words: string[]; icon: string; onPick: (w: string) => void; label?: (w: string) => string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {words.map((w) => (
        <button
          key={w}
          type="button"
          onClick={() => onPick(w)}
          className="rounded-full border border-kart-line px-3 py-1.5 text-sm font-semibold hover:border-kart-green hover:text-kart-green"
        >
          {icon} {label(w)}
        </button>
      ))}
    </div>
  );
}
