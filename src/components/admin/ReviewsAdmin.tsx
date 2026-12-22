"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { ReviewRow, type AdminReview } from "./ReviewRow";
import { btnGhost, Card, PageHead } from "./ui";

const TABS = [
  { key: "", label: "All" },
  { key: "product", label: "Items" },
  { key: "store", label: "Shops" },
  { key: "rider", label: "Riders" },
];
const PAGE = 50;
type Answer = { reviews: AdminReview[]; total: number };

// Every rating customers gave, newest first.
export function ReviewsAdmin() {
  const [kind, setKind] = useState("");
  const [low, setLow] = useState(false);
  const [data, setData] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  const url = `/api/admin/reviews?limit=${PAGE}${kind ? `&kind=${kind}` : ""}${low ? "&maxStars=3" : ""}`;

  useEffect(() => {
    let stale = false;
    void apiFetch<Answer>(url).then((r) => {
      if (stale) return;
      if (r.ok) setData(r.data);
      setError(r.ok ? "" : r.error);
    });
    return () => {
      stale = true;
    };
  }, [url]);

  const more = async () => {
    if (!data) return;
    const r = await apiFetch<Answer>(`${url}&offset=${data.reviews.length}`);
    if (r.ok) setData({ total: r.data.total, reviews: [...data.reviews, ...r.data.reviews] });
    else setError(r.error);
  };

  return (
    <div className="max-w-4xl">
      <PageHead title="Ratings" sub="Only customers whose order was delivered can rate. You can hide a rude comment; its stars still count." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={kind === t.key}
            onClick={() => setKind(t.key)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-bold ${kind === t.key ? "bg-kart-green text-white" : "border border-kart-line bg-white hover:border-kart-green"}`}
          >
            {t.label}
          </button>
        ))}
        <label className="ml-2 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} className="size-4 accent-kart-green" /> 3 stars or less
        </label>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {!data ? (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      ) : (
        <Card title={`${data.total} ${data.total === 1 ? "rating" : "ratings"}`}>
          {!data.reviews.length && <p className="py-6 text-center text-sm text-kart-muted">No ratings here yet. Customers can rate an order once it is delivered.</p>}
          <ul className="divide-y divide-kart-line">
            {data.reviews.map((r) => (
              <ReviewRow key={r.id} review={r} onChange={(n) => setData({ ...data, reviews: data.reviews.map((x) => (x.id === n.id ? n : x)) })} />
            ))}
          </ul>
          {data.reviews.length < data.total && (
            <button type="button" onClick={() => void more()} className={`${btnGhost} mt-3`}>
              Show more
            </button>
          )}
        </Card>
      )}
    </div>
  );
}
