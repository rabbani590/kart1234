"use client";

import { useState } from "react";
import { Stars } from "@/components/reviews/Stars";
import { apiFetch } from "@/lib/backend";
import { formatOrderDate } from "@/lib/orders";

export type AdminReview = {
  id: string;
  userId: string;
  kind: "product" | "store" | "rider";
  label: string;
  orderId: string;
  stars: number;
  text?: string;
  name?: string;
  hidden: boolean;
  at: number;
};

const KIND = { product: "Item", store: "Shop", rider: "Rider" };

/** One rating, with a switch to hide its comment from customers. */
export function ReviewRow({ review, onChange }: { review: AdminReview; onChange: (r: AdminReview) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = async () => {
    setBusy(true);
    const r = await apiFetch<{ review: AdminReview }>(`/api/admin/reviews/${encodeURIComponent(review.id)}`, { method: "PATCH", body: { hidden: !review.hidden } });
    setBusy(false);
    setError(r.ok ? "" : r.error);
    if (r.ok) onChange(r.data.review);
  };
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars n={review.stars} />
        <b>{review.label}</b>
        <span className="rounded-full bg-kart-offwhite px-2 py-0.5 text-xs font-bold text-kart-muted">{KIND[review.kind]}</span>
        {review.hidden && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">Comment hidden</span>}
      </div>
      {review.text && <p className={`mt-1 break-words whitespace-pre-line ${review.hidden ? "text-kart-muted line-through" : ""}`}>{review.text}</p>}
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-kart-muted">
        <span>
          {review.name ?? "Customer"} · order #{review.orderId} · {formatOrderDate(review.at)}
        </span>
        {review.text && review.kind !== "rider" && (
          <button type="button" disabled={busy} onClick={() => void toggle()} className="py-1 font-bold text-kart-green hover:underline disabled:opacity-50">
            {review.hidden ? "Show comment" : "Hide comment"}
          </button>
        )}
      </p>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
    </li>
  );
}
