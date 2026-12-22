"use client";

import { useRef, useState } from "react";
import { productsToCsv, readPriceStockCsv, type CsvResult } from "@/lib/admin/helpers";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";
import type { Product } from "@/lib/types";
import { btnGhost, btnPrimary, inputFit } from "./ui";

type Row = Product & { stock: number };

// Changes many selected products at once.
export function BulkBar({ ids, products, onDone }: { ids: number[]; products: Row[]; onDone: () => void }) {
  const [pct, setPct] = useState("5");
  const [qty, setQty] = useState("20");
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const chosen = products.filter((p) => ids.includes(p.id));

  const changePrice = (sign: 1 | -1) => {
    const n = Number(pct);
    if (!Number.isFinite(n) || n <= 0) return setNote("Type a percent above 0.");
    const { setPrice } = useCatalogAdmin.getState();
    let capped = 0;
    for (const p of chosen) {
      let price = Math.max(1, Math.round(p.price * (1 + (sign * n) / 100)));
      if (price > p.mrp) {
        price = p.mrp;
        capped++;
      }
      if (price !== p.price) setPrice(p.id, price);
    }
    setNote(
      `Prices ${sign > 0 ? "raised" : "cut"} ${n}% on ${chosen.length} products.` +
        (capped ? ` ${capped} stopped at their MRP, since price can't go above MRP.` : ""),
    );
  };

  const changeStock = (mode: "set" | "add") => {
    const n = Math.round(Number(qty));
    if (!Number.isFinite(n) || n < 0) return setNote("Type a number of units.");
    const { setStock } = useCatalogAdmin.getState();
    for (const p of chosen) setStock(p.id, mode === "set" ? n : p.stock + n);
    setNote(mode === "set" ? `Stock set to ${n} on ${chosen.length} products.` : `Added ${n} units to ${chosen.length} products.`);
  };

  const remove = () => {
    const { deleteProduct } = useCatalogAdmin.getState();
    chosen.forEach((p) => deleteProduct(p.id));
    setConfirmDelete(false);
    onDone();
  };

  return (
    <div className="mb-3 rounded-2xl border-2 border-kart-green bg-white p-3 shadow-kart-lg md:sticky md:top-2 md:z-[5]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <b>{chosen.length} selected</b>
        <span className="flex items-center gap-1.5">
          Price
          <input aria-label="Percent" type="number" min={1} value={pct} onChange={(e) => setPct(e.target.value)} className={`${inputFit} h-9 w-16`} />%
          <button type="button" onClick={() => changePrice(1)} className="h-9 rounded-lg bg-kart-mint px-2.5 font-bold text-kart-green-dark hover:bg-kart-mint-2">
            Raise
          </button>
          <button type="button" onClick={() => changePrice(-1)} className="h-9 rounded-lg bg-kart-mint px-2.5 font-bold text-kart-green-dark hover:bg-kart-mint-2">
            Cut
          </button>
        </span>
        <span className="flex items-center gap-1.5">
          Stock
          <input aria-label="Units" type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputFit} h-9 w-16`} />
          <button type="button" onClick={() => changeStock("add")} className="h-9 rounded-lg bg-kart-mint px-2.5 font-bold text-kart-green-dark hover:bg-kart-mint-2">
            Add
          </button>
          <button type="button" onClick={() => changeStock("set")} className="h-9 rounded-lg bg-kart-mint px-2.5 font-bold text-kart-green-dark hover:bg-kart-mint-2">
            Set to
          </button>
        </span>
        {confirmDelete ? (
          <span className="flex items-center gap-1.5">
            Delete {chosen.length}?
            <button type="button" onClick={remove} className="h-9 rounded-lg bg-red-600 px-2.5 font-bold text-white hover:bg-red-700">
              Yes, delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="h-9 rounded-lg px-2.5 font-bold hover:bg-kart-offwhite">
              No
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="h-9 rounded-lg px-2.5 font-bold text-red-700 hover:bg-red-50">
            Delete
          </button>
        )}
        <button type="button" onClick={onDone} className="ml-auto h-9 rounded-lg px-2.5 font-bold text-kart-muted hover:bg-kart-offwhite">
          Clear selection
        </button>
      </div>
      {note && (
        <p role="status" className="mt-2 text-sm font-semibold text-kart-green-dark">
          {note}
        </p>
      )}
    </div>
  );
}

// Download prices and stock as a spreadsheet, edit it in Excel or Google Sheets, upload it back.
export function CsvTools({ products }: { products: Row[] }) {
  const file = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<CsvResult | null>(null);

  const download = () => {
    const blob = new Blob(["\uFEFF" + productsToCsv(products)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pakkinti-basket-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setResult(readPriceStockCsv(await f.text(), products));
    if (file.current) file.current.value = "";
  };

  const apply = () => {
    if (!result) return;
    const { setPrice, setStock, saveProduct } = useCatalogAdmin.getState();
    for (const c of result.changes) {
      const p = products.find((x) => x.id === c.id);
      if (!p) continue;
      if (c.mrp) {
        const { name, brand, category, subcategory, unit, icon, description } = p;
        saveProduct(p.id, { name, brand, category, subcategory, unit, icon, description, price: c.price?.[1] ?? p.price, mrp: c.mrp[1] }, c.stock?.[1] ?? p.stock);
      } else {
        if (c.price) setPrice(c.id, c.price[1]);
        if (c.stock) setStock(c.id, c.stock[1]);
      }
    }
    setResult(null);
  };

  return (
    <>
      <button type="button" onClick={download} className={btnGhost} title="Prices and stock as a spreadsheet">
        ⬇ Download sheet
      </button>
      <button type="button" onClick={() => file.current?.click()} className={btnGhost} title="Upload the edited sheet">
        ⬆ Upload sheet
      </button>
      <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => upload(e.target.files?.[0])} />

      {result && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={() => setResult(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Check sheet changes"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-kart-lg md:rounded-3xl"
          >
            <h2 className="text-lg font-extrabold">Check before saving</h2>
            <p className="text-sm text-kart-muted">
              {result.changes.length ? `${result.changes.length} products will change.` : "Nothing in the sheet is different from now."}
            </p>
            {result.changes.length > 0 && (
              <ul className="mt-3 divide-y divide-kart-line text-sm">
                {result.changes.slice(0, 60).map((c) => (
                  <li key={c.id} className="py-1.5">
                    <b>{c.name}</b>
                    {c.price && <span className="ml-2">Price ₹{c.price[0]} → ₹{c.price[1]}</span>}
                    {c.mrp && <span className="ml-2">MRP ₹{c.mrp[0]} → ₹{c.mrp[1]}</span>}
                    {c.stock && (
                      <span className="ml-2">
                        Stock {c.stock[0]} → {c.stock[1]}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {result.problems.length > 0 && (
              <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                <b>Skipped rows</b>
                <ul className="mt-1 list-disc pl-5">
                  {result.problems.slice(0, 10).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setResult(null)} className={btnGhost}>
                Cancel
              </button>
              <button type="button" disabled={!result.changes.length} onClick={apply} className={btnPrimary}>
                Save {result.changes.length} changes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
