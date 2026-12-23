"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { discountOf, readyList } from "@/lib/api";
import { rupee } from "@/lib/format";
import { LOW_STOCK, useCatalogAdmin, useShopState, type ProductDraft } from "@/lib/store/catalog-admin";
import type { Category, Product } from "@/lib/types";
import { describeProduct, guessFromName, suggestMrp } from "@/lib/admin/helpers";
import { suggestEmojis } from "@/lib/search/emoji-library";
import { hasFacts } from "@/lib/nutrition";
import { isFood } from "@/lib/is-food";
import { FactsFields, fromDraft, toDraft } from "./FactsFields";
import { ReadyList } from "./ReadyList";
import { EmojiPicker } from "./EmojiPicker";
import { BulkBar, CsvTools } from "./ProductTools";
import { btnGhost, btnPrimary, Card, inputCls, PageHead, StockPill, useAdminCatalog } from "./ui";

type Row = Product & { stock: number };
type StockFilter = "all" | "low" | "out" | "facts";

export function ProductsAdmin() {
  const { products, categories } = useAdminCatalog();
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const stockFilter = (params.get("stock") as StockFilter) || "all";
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const shop = useShopState();
  // An empty shop starts with the ready list, which then stays open while items are added.
  if (shop === "empty" && !ready) setReady(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  // ?edit=<id> and ?add=1 open the editor (used by quick search and voice commands).
  const editParam = params.get("edit");
  const addParam = params.get("add");
  const [lastParams, setLastParams] = useState("");
  const paramKey = `${editParam}|${addParam}`;
  if (paramKey !== lastParams) {
    setLastParams(paramKey);
    if (addParam) setEditing("new");
    else if (editParam) {
      const p = products.find((x) => x.id === Number(editParam));
      if (p) setEditing(p);
    }
  }
  const closeEditor = () => {
    setEditing(null);
    if (editParam || addParam) router.replace(stockFilter === "all" ? "/admin/products" : `/admin/products?stock=${stockFilter}`, { scroll: false });
  };
  const setPrice = useCatalogAdmin((s) => s.setPrice);
  const setStock = useCatalogAdmin((s) => s.setStock);
  const remove = useCatalogAdmin((s) => s.deleteProduct);

  const s = q.trim().toLowerCase();
  const rows = products.filter(
    (p) =>
      (cat === "all" || p.category === cat) &&
      (stockFilter === "all" || (stockFilter === "facts" ? isFood(p) && !hasFacts(p) : stockFilter === "out" ? p.stock <= 0 : p.stock <= LOW_STOCK)) &&
      (!s || [p.name, p.brand, p.subcategory, String(p.id)].some((f) => f.toLowerCase().includes(s))),
  );
  const allShownSelected = rows.length > 0 && rows.every((p) => selected.has(p.id));
  const toggle = (id: number) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(rows.map((p) => p.id)));
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

  return (
    <>
      <PageHead
        title="Products"
        sub={`${products.length} products · prices, stock and details`}
        action={
          <div className="flex flex-wrap gap-2">
            <CsvTools products={products} />
            {!ready && (
              <button type="button" onClick={() => setReady(true)} className={btnGhost}>
                Ready list
              </button>
            )}
            <button type="button" onClick={() => setEditing("new")} className={btnPrimary}>
              + Add product
            </button>
          </div>
        }
      />

      {shop === "empty" && (
        <p className="mb-4 rounded-2xl bg-kart-mint p-4 text-sm">
          <b>Your shop has no products yet.</b> Customers see “Products are coming soon”. Add your first items from the ready list below.
        </p>
      )}
      {ready && <ReadyList products={products} categories={categories} onClose={shop === "empty" ? undefined : () => setReady(false)} />}

      {selected.size > 0 && (
        <BulkBar ids={[...selected]} products={products} onDone={() => setSelected(new Set())} />
      )}

      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            type="search"
            placeholder="Search name, brand or ID"
            aria-label="Search the catalogue"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={`${inputCls} max-w-xs`}
          />
          <select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)} className={`${inputCls} max-w-56`}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <div role="group" aria-label="Stock" className="flex overflow-hidden rounded-lg border border-kart-line text-sm font-bold">
            {(["all", "low", "out", "facts"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={stockFilter === f}
                onClick={() => router.replace(f === "all" ? "/admin/products" : `/admin/products?stock=${f}`, { scroll: false })}
                className={`px-3 ${stockFilter === f ? "bg-kart-green text-white" : "bg-white hover:bg-kart-offwhite"}`}
              >
                {f === "all" ? "All stock" : f === "low" ? "Low" : f === "out" ? "Out" : "No packet facts"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-kart-line text-xs text-kart-muted uppercase">
              <tr>
                <th className="w-8 py-2">
                  <input type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={toggleAll} className="size-4 accent-kart-green" />
                </th>
                <th className="py-2 pr-2 font-bold">Product</th>
                <th className="px-2 font-bold">Category</th>
                <th className="px-2 font-bold">Price (₹)</th>
                <th className="px-2 font-bold">MRP</th>
                <th className="px-2 font-bold">In stock</th>
                <th className="px-2 font-bold">Set stock</th>
                <th className="pl-2 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kart-line">
              {rows.map((p) => (
                <tr key={p.id} className={`align-middle ${selected.has(p.id) ? "bg-kart-mint/50" : ""}`}>
                  <td className="py-2">
                    <input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-kart-green" />
                  </td>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-kart-offwhite text-2xl" aria-hidden>
                        {p.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-xs text-kart-muted">
                          {p.brand} · {p.unit} · ID {p.id}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 text-xs">
                    {catName(p.category)}
                    <span className="block text-kart-muted">{p.subcategory}</span>
                  </td>
                  <td className="px-2">
                    <NumberCell label={`Price of ${p.name}`} value={p.price} min={1} max={p.mrp} onCommit={(v) => setPrice(p.id, v)} />
                    {discountOf(p) > 0 && <span className="block text-xs font-bold whitespace-nowrap text-kart-green">{discountOf(p)}% off</span>}
                  </td>
                  <td className="px-2 text-kart-muted tabular-nums">{rupee(p.mrp)}</td>
                  <td className="px-2 whitespace-nowrap">
                    <StockPill qty={p.stock} />
                    {p.stock <= LOW_STOCK && (
                      <button
                        type="button"
                        onClick={() => setStock(p.id, p.stock + 10)}
                        title="Add 10 to stock"
                        className="ml-1.5 rounded-md bg-kart-mint px-1.5 py-0.5 text-xs font-bold text-kart-green-dark hover:bg-kart-mint-2"
                      >
                        +10
                      </button>
                    )}
                  </td>
                  <td className="px-2">
                    <NumberCell label={`Stock of ${p.name}`} value={p.stock} min={0} onCommit={(v) => setStock(p.id, v)} />
                  </td>
                  <td className="pl-2 text-right whitespace-nowrap">
                    {confirmDelete === p.id ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="text-xs">Delete?</span>
                        <button
                          type="button"
                          onClick={() => {
                            remove(p.id);
                            setConfirmDelete(null);
                          }}
                          className="rounded-md bg-red-600 px-2 py-1 text-xs font-bold text-white hover:bg-red-700"
                        >
                          Yes
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-md px-2 py-1 text-xs font-bold hover:bg-kart-offwhite">
                          No
                        </button>
                      </span>
                    ) : (
                      <>
                        <button type="button" onClick={() => setEditing(p)} className="rounded-md px-2 py-1 font-bold text-kart-green hover:bg-kart-mint">
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(p.id)}
                          className="rounded-md px-2 py-1 font-bold text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-8 text-center text-sm text-kart-muted">No products match.</p>}
        </div>
      </Card>

      {editing && (
        <ProductEditor product={editing === "new" ? null : editing} categories={categories} products={products} onClose={closeEditor} />
      )}
    </>
  );
}

// Number input that saves on Enter or when it loses focus.
// A price can't go above the MRP (max): the box goes back and says why.
function NumberCell(props: { value: number; min: number; max?: number; label: string; onCommit: (v: number) => void }) {
  const { value, min, max, label, onCommit } = props;
  const [text, setText] = useState(String(value));
  const [prev, setPrev] = useState(value);
  const [tooHigh, setTooHigh] = useState(false);
  if (prev !== value) {
    setPrev(value);
    setText(String(value));
  }
  const commit = () => {
    // Number("") is 0, so an emptied box counts as a slip and is put back.
    const n = text.trim() === "" ? NaN : Math.round(Number(text));
    const over = max !== undefined && n > max;
    setTooHigh(over);
    if (Number.isFinite(n) && n >= min && !over && n !== value) onCommit(n);
    else setText(String(value));
  };
  return (
    <>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        aria-label={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="h-9 w-20 rounded-lg border border-kart-line px-2 text-sm tabular-nums outline-none focus:border-kart-green"
      />
      {tooHigh && (
        <span role="alert" className="block text-xs font-bold text-red-700">
          Max MRP ₹{max}
        </span>
      )}
    </>
  );
}

function ProductEditor({
  product,
  categories,
  products,
  onClose,
}: {
  product: Row | null;
  categories: Category[];
  products: Row[];
  onClose: () => void;
}) {
  const save = useCatalogAdmin((s) => s.saveProduct);
  const [d, setD] = useState<ProductDraft>(() => ({
    name: product?.name ?? "",
    brand: product?.brand ?? "Pakkinti Fresh",
    category: product?.category ?? categories[0].slug,
    subcategory: product?.subcategory || categories[0].subcategories[0] || "General",
    unit: product?.unit ?? "",
    price: product?.price ?? 0,
    mrp: product?.mrp ?? 0,
    icon: product?.icon ?? "🛒",
    description: product?.description ?? "",
    tags: product?.tags ?? [],
  }));
  const [facts, setFacts] = useState(() => toDraft(product));
  const [stock, setStock] = useState(product?.stock ?? 20);
  const [error, setError] = useState("");
  // Until the manager picks an emoji, a new product's picture follows its name.
  const [picked, setPicked] = useState(!!product && product.icon !== "🛒");
  const cat = categories.find((c) => c.slug === d.category);
  const set = <K extends keyof ProductDraft>(k: K, v: ProductDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Fills blanks from a similar product and writes a description.
  const autofill = () => {
    if (!d.name.trim()) return setError("Type the product name first, then tap Fill in for me.");
    const like = guessFromName(d.name, [...products.filter((p) => p.id !== product?.id), ...readyList()]);
    const next = { ...d };
    if (like) {
      next.category = like.category;
      next.subcategory = like.subcategory;
      if (!product && products.some((p) => p.id === like.id)) next.brand = like.brand; // the ready list's brands are made up
      if (!picked) next.icon = suggestEmojis(d.name, 1)[0] ?? like.icon;
      if (!next.unit) next.unit = like.unit;
    }
    if (!next.mrp || next.mrp < next.price) next.mrp = suggestMrp(next.price);
    next.description = describeProduct(next);
    setD(next);
    setError("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!d.name.trim() || !d.unit.trim()) return setError("Name and pack size are needed.");
    if (d.price <= 0) return setError("Price must be more than ₹0.");
    if (d.mrp < d.price) return setError("MRP can't be lower than the selling price.");
    const packet = fromDraft(facts);
    if (typeof packet === "string") return setError(packet);
    save(product?.id ?? null, { ...d, ...packet, name: d.name.trim(), unit: d.unit.trim() }, stock);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={product ? `Edit ${product.name}` : "Add product"}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-kart-lg md:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{product ? "Edit product" : "Add product"}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl hover:bg-kart-mint">
            ×
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <input
              required
              value={d.name}
              onChange={(e) => {
                const name = e.target.value;
                setD((x) => ({ ...x, name, icon: product || picked ? x.icon : (suggestEmojis(name, 1)[0] ?? "🛒") }));
              }}
              className={inputCls}
            />
          </Field>
          <Field label="Brand">
            <input value={d.brand} onChange={(e) => set("brand", e.target.value)} className={inputCls} />
          </Field>
          <Field label="Pack size">
            <input required placeholder="e.g. 500 g" value={d.unit} onChange={(e) => set("unit", e.target.value)} className={inputCls} />
          </Field>
          <Field label="Category">
            <select
              value={d.category}
              onChange={(e) => {
                const c = categories.find((x) => x.slug === e.target.value);
                setD((x) => ({ ...x, category: e.target.value, subcategory: c?.subcategories[0] ?? "General" }));
              }}
              className={inputCls}
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sub-category">
            <select value={d.subcategory} onChange={(e) => set("subcategory", e.target.value)} className={inputCls}>
              {(cat?.subcategories.length ? cat.subcategories : ["General"]).map((sc) => (
                <option key={sc}>{sc}</option>
              ))}
            </select>
          </Field>
          <Field label="Selling price (₹)">
            <input type="number" min={1} required value={d.price || ""} onChange={(e) => set("price", Number(e.target.value))} className={inputCls} />
          </Field>
          <Field label="MRP (₹)">
            <input type="number" min={1} required value={d.mrp || ""} onChange={(e) => set("mrp", Number(e.target.value))} className={inputCls} />
          </Field>
          <Field label="Units in stock">
            <input type="number" min={0} required value={stock} onChange={(e) => setStock(Math.max(0, Number(e.target.value)))} className={inputCls} />
          </Field>
          <div className="text-sm font-semibold">
            Emoji
            <EmojiPicker
              value={d.icon}
              productName={d.name}
              onPick={(icon) => {
                set("icon", icon);
                setPicked(true);
              }}
            />
          </div>
          <div className="col-span-2 -mb-1">
            <button
              type="button"
              onClick={autofill}
              className="h-9 rounded-lg bg-kart-mint px-3 text-sm font-bold text-kart-green-dark hover:bg-kart-mint-2"
            >
              ✨ Fill in for me
            </button>
            <span className="ml-2 text-xs text-kart-muted">Picks category and picture from similar items, suggests MRP and writes the description.</span>
          </div>
          <fieldset className="col-span-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">
            {[
              ["farm", "Fresh from a local farmer"],
              ["bestseller", "Show under Bestsellers"],
            ].map(([tag, label]) => (
              <label key={tag} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={d.tags?.includes(tag) ?? false}
                  onChange={(e) => set("tags", [...(d.tags ?? []).filter((x) => x !== tag), ...(e.target.checked ? [tag] : [])])}
                  className="size-4 accent-kart-green"
                />
                {label}
              </label>
            ))}
          </fieldset>
          <Field label="Description" className="col-span-2">
            <textarea rows={3} value={d.description} onChange={(e) => set("description", e.target.value)} className={`${inputCls} h-auto py-2`} />
          </Field>
          <FactsFields value={facts} onChange={setFacts} />
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary}>
            {product ? "Save changes" : "Add product"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block text-sm font-semibold ${className}`}>
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
