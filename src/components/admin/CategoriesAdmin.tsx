"use client";

import { useState, type FormEvent } from "react";
import { LOW_STOCK, useCatalogAdmin } from "@/lib/store/catalog-admin";
import { btnPrimary, Card, inputCls, inputFit, PageHead, useAdminCatalog } from "./ui";

export function CategoriesAdmin() {
  const { products, categories } = useAdminCatalog();
  const addCategory = useCatalogAdmin((s) => s.addCategory);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🛒");
  const [error, setError] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!addCategory(name.trim(), icon.trim())) return setError("A category with that name already exists.");
    setName("");
    setError("");
  };

  return (
    <>
      <PageHead title="Categories" sub={`${categories.length} categories in the shop`} />
      <Card title="Add a category" className="mb-4">
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <input aria-label="Icon" value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} className={`${inputFit} w-16 text-center`} />
          <input
            aria-label="Category name"
            placeholder="e.g. Pooja Needs"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${inputCls} max-w-xs flex-1`}
          />
          <button type="submit" className={btnPrimary}>
            Add category
          </button>
        </form>
        {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const inCat = products.filter((p) => p.category === c.slug);
          const low = inCat.filter((p) => p.stock <= LOW_STOCK).length;
          return (
            <Card key={c.slug}>
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-xl bg-kart-mint text-3xl" aria-hidden>
                  {c.icon}
                </span>
                <div>
                  <h2 className="font-extrabold">{c.name}</h2>
                  <p className="text-xs text-kart-muted">
                    {inCat.length} products{low > 0 && <span className="font-bold text-[#8a5a00]"> · {low} low on stock</span>}
                  </p>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {c.subcategories.map((sc) => (
                  <li key={sc} className="rounded-full bg-kart-offwhite px-2.5 py-1 text-xs font-semibold">
                    {sc} <span className="text-kart-muted">{inCat.filter((p) => p.subcategory === sc).length}</span>
                  </li>
                ))}
              </ul>
              <AddSub slug={c.slug} />
            </Card>
          );
        })}
      </div>
    </>
  );
}

function AddSub({ slug }: { slug: string }) {
  const add = useCatalogAdmin((s) => s.addSubcategory);
  const [v, setV] = useState("");
  const [error, setError] = useState("");
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.trim()) return;
          if (!add(slug, v.trim())) return setError(`"${v.trim()}" is already in this category.`);
          setV("");
          setError("");
        }}
        className="mt-3 flex gap-2"
      >
        <input aria-label="New sub-category" placeholder="New sub-category" value={v} onChange={(e) => setV(e.target.value)} className={`${inputCls} h-9`} />
        <button type="submit" className="h-9 shrink-0 rounded-lg bg-kart-mint px-3 text-sm font-bold text-kart-green-dark hover:bg-kart-mint-2">
          Add
        </button>
      </form>
      {error && <p className="mt-1 text-xs font-semibold text-red-700">{error}</p>}
    </>
  );
}
