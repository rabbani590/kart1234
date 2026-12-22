"use client";

// Common grocery items the store can add without typing everything: pick one, give it the
// store's own price and stock. The list's own prices are samples, so they are never shown.
import { useMemo, useState } from "react";
import { readyList } from "@/lib/api";
import { apiFetch } from "@/lib/backend";
import { translate } from "@/lib/i18n/translate";
import { matchesLocalName } from "@/lib/search/local-names";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";
import type { Category, Product } from "@/lib/types";
import { btnGhost, btnPrimary, Card, inputCls, inputFit } from "./ui";

const HOUSE_BRAND = "Pakkinti Fresh";
const SHOWN = 40;
const keyOf = (p: { group: string; unit: string }) => `${p.group}|${p.unit.trim().toLowerCase()}`;

export function ReadyList({ products, categories, onClose }: { products: Product[]; categories: Category[]; onClose?: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [more, setMore] = useState(false);
  const [note, setNote] = useState("");
  const inShop = useMemo(() => new Set(products.map(keyOf)), [products]);
  const s = q.trim().toLowerCase();
  const list = readyList().filter(
    (p) =>
      !inShop.has(keyOf(p)) &&
      (cat === "all" || p.category === cat) &&
      (!s || [p.name, p.subcategory, translate("te", p.name)].some((f) => f.toLowerCase().includes(s)) || matchesLocalName(p, s)),
  );
  const shown = more ? list : list.slice(0, SHOWN);

  return (
    <Card className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold">Ready list</h2>
          <p className="text-sm text-kart-muted">Type your own price and stock, then tap Add. Customers see the item at once.</p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className={btnGhost}>
            Close
          </button>
        )}
      </div>
      <div className="my-3 flex flex-wrap gap-2">
        <input type="search" placeholder="Search, e.g. onion or ఉల్లిపాయ" aria-label="Search the ready list" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} max-w-xs`} />
        <select aria-label="Ready list category" value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputCls} max-w-56`}>
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {note && (
        <p role="status" className="mb-2 text-sm font-semibold text-kart-green-dark">
          ✓ {note}
        </p>
      )}
      <ul className="divide-y divide-kart-line">
        {shown.map((p) => (
          <ReadyRow key={p.id} item={p} onAdded={setNote} />
        ))}
      </ul>
      {!list.length && <p className="py-6 text-center text-sm text-kart-muted">Nothing left here. Use “Add product” for anything else.</p>}
      {list.length > shown.length && (
        <button type="button" onClick={() => setMore(true)} className={`${btnGhost} mt-3`}>
          Show all {list.length}
        </button>
      )}
    </Card>
  );
}

function ReadyRow({ item, onAdded }: { item: Product; onAdded: (note: string) => void }) {
  const addSaved = useCatalogAdmin((s) => s.addSaved);
  const [unit, setUnit] = useState(item.unit);
  // Other brands in the list are made up, so the store types the real one.
  const [brand, setBrand] = useState(item.brand === HOUSE_BRAND ? HOUSE_BRAND : "");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = async () => {
    const [p, m, n] = [Number(price), Number(mrp || price), Number(stock)];
    if (!brand.trim() || !unit.trim()) return setError("Type the brand and the pack size.");
    if (!Number.isInteger(p) || p < 1) return setError("Type your selling price in whole rupees.");
    if (!Number.isInteger(m) || m < p) return setError("MRP can't be lower than the selling price.");
    if (stock.trim() === "" || !Number.isInteger(n) || n < 0) return setError("Type how many you have in stock.");
    setBusy(true);
    setError("");
    const r = await apiFetch<{ product: Product & { stock: number } }>("/api/admin/products", {
      body: {
        name: item.name,
        brand: brand.trim(),
        category: item.category,
        subcategory: item.subcategory,
        unit: unit.trim(),
        icon: item.icon,
        group: item.group, // recipes and other pack sizes find it by this
        price: p,
        mrp: m,
        stock: n,
      },
    });
    setBusy(false);
    if (!r.ok) return setError(r.status === 401 ? "Please sign in again, then add it." : r.error);
    const { stock: qty, ...product } = r.data.product;
    onAdded(`${item.name} (${product.unit}) is in your shop for ₹${product.price}.`);
    addSaved(product, qty);
  };

  const box = `${inputFit} h-10`;
  return (
    <li>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
        className="flex flex-wrap items-center gap-2 py-2.5"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-kart-offwhite text-2xl" aria-hidden>
          {item.icon}
        </span>
        <span className="min-w-40 flex-1 text-sm">
          <b className="block">{item.name}</b>
          <span className="text-xs text-kart-muted">{item.subcategory}</span>
        </span>
        <input aria-label={`Brand of ${item.name}`} placeholder="Brand" value={brand} onChange={(e) => setBrand(e.target.value)} className={`${box} w-32`} />
        <input aria-label={`Pack size of ${item.name}`} placeholder="Pack size" value={unit} onChange={(e) => setUnit(e.target.value)} className={`${box} w-28`} />
        <input aria-label={`Price of ${item.name}`} placeholder="Price ₹" type="number" min={1} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} className={`${box} w-24`} />
        <input aria-label={`MRP of ${item.name}`} placeholder="MRP ₹" type="number" min={1} inputMode="numeric" value={mrp} onChange={(e) => setMrp(e.target.value)} className={`${box} w-24`} />
        <input aria-label={`Stock of ${item.name}`} placeholder="Stock" type="number" min={0} inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className={`${box} w-20`} />
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Adding…" : "Add"}
        </button>
        {error && (
          <p role="alert" className="w-full text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
      </form>
    </li>
  );
}
