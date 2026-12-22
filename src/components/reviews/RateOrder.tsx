"use client";

// "Rate this order" on a delivered order: each item, the shop and the rider.
import { useEffect, useState } from "react";
import { Sheet } from "@/components/orders/OrderActions";
import { apiFetch } from "@/lib/backend";
import { useT, useUnit } from "@/lib/i18n";
import { orderProgress, type Order } from "@/lib/orders";
import { useNow } from "@/lib/store/orders";
import { StarInput } from "./Stars";

type Given = { stars: number | null; text: string };
type Review = {
  rated: boolean;
  products: ({ productId: number; name: string; icon: string; unit: string } & Given)[];
  store: { id: string; name: string } & Given;
  rider: ({ name: string } & Given) | null;
};
type Draft = Record<string, { stars: number; text: string }>;

const url = (id: string) => `/api/orders/${encodeURIComponent(id)}/review`;
const keyOf = (productId: number) => `p${productId}`;

function draftOf(r: Review): Draft {
  const one = (g: Given) => ({ stars: g.stars ?? 0, text: g.text });
  return { store: one(r.store), ...(r.rider ? { rider: one(r.rider) } : {}), ...Object.fromEntries(r.products.map((p) => [keyOf(p.productId), one(p)])) };
}

export function RateOrderButton({ order, className = "" }: { order: Order; className?: string }) {
  const t = useT();
  const now = useNow();
  const [open, setOpen] = useState(false);
  if (!now || order.cancelledAt || !orderProgress(order, now).delivered) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`rounded-xl border-[1.5px] border-kart-green bg-kart-mint px-4 py-2.5 text-sm font-bold text-kart-green-dark hover:bg-kart-mint-2 ${className}`}>
        ★ {t("Rate this order")}
      </button>
      {open && <RateSheet orderId={order.id} onClose={() => setOpen(false)} />}
    </>
  );
}

function RateSheet({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const t = useT();
  const unit = useUnit();
  const [review, setReview] = useState<Review | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [state, setState] = useState<"edit" | "saving" | "done">("edit");
  const [error, setError] = useState("");

  useEffect(() => {
    let stale = false;
    void apiFetch<{ review: Review }>(url(orderId)).then((r) => {
      if (stale) return;
      if (!r.ok) return setError(r.error);
      setReview(r.data.review);
      setDraft(draftOf(r.data.review));
    });
    return () => {
      stale = true;
    };
  }, [orderId]);

  const set = (key: string, change: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...change } }));
  const given = Object.values(draft).some((d) => d.stars > 0);

  async function save() {
    if (!review) return;
    setState("saving");
    setError("");
    const before = draftOf(review);
    // Only what changed: an old rating of the same item keeps its date.
    const changed = (key: string) => (draft[key]?.stars && (draft[key].stars !== before[key].stars || draft[key].text.trim() !== before[key].text) ? draft[key] : undefined);
    const body = {
      products: review.products.flatMap((p) => {
        const c = changed(keyOf(p.productId));
        return c ? [{ productId: p.productId, ...c }] : [];
      }),
      store: changed("store"),
      rider: review.rider ? changed("rider") : undefined,
    };
    if (!body.products.length && !body.store && !body.rider) return setState("done");
    const r = await apiFetch<{ review: Review }>(url(orderId), { method: "PUT", body });
    if (r.ok) return setState("done");
    setError(r.error);
    setState("edit");
  }

  const field = (key: string, title: string, hint?: string, icon?: string) => (
    <li key={key} className="border-b border-kart-line py-3 last:border-0">
      <p className="flex items-center gap-2 text-sm font-bold">
        {icon && <span className="text-2xl" aria-hidden>{icon}</span>}
        <span className="min-w-0">
          {title}
          {hint && <span className="block text-xs font-normal text-kart-muted">{hint}</span>}
        </span>
      </p>
      <StarInput label={title} value={draft[key]?.stars ?? 0} onChange={(stars) => set(key, { stars })} />
      {(draft[key]?.stars ?? 0) > 0 && (
        <textarea
          rows={2}
          maxLength={500}
          value={draft[key].text}
          onChange={(e) => set(key, { text: e.target.value })}
          aria-label={`${t("Comment (optional)")}: ${title}`}
          placeholder={t("Comment (optional)")}
          className="mt-1 w-full rounded-xl border-[1.5px] border-kart-line px-3 py-2 text-base outline-none focus:border-kart-green"
        />
      )}
    </li>
  );

  return (
    <Sheet title={t("Rate this order")} onClose={onClose}>
      {state === "done" ? (
        <div className="py-4 text-center">
          <div className="text-5xl" aria-hidden>🙏</div>
          <p className="mt-2 font-semibold">{t("Thank you! Your rating is saved.")}</p>
          <button type="button" onClick={onClose} className="mt-4 h-12 w-full rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark">
            {t("Done")}
          </button>
        </div>
      ) : review ? (
        <>
          <ul>
            {field("store", review.store.name, t("Packing and quality"), "🏪")}
            {review.rider && field("rider", review.rider.name, t("Your delivery partner"), "🛵")}
            {review.products.map((p) => field(keyOf(p.productId), t(p.name), unit(p.unit), p.icon))}
          </ul>
          <p className="mt-2 text-xs text-kart-muted">{t("Comments on items and shops are shown to other customers with your first name.")}</p>
          <button type="button" disabled={!given || state === "saving"} onClick={() => void save()} className="mt-3 h-12 w-full rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark disabled:opacity-50">
            {t("Save rating")}
          </button>
        </>
      ) : (
        !error && <div className="h-40 animate-pulse rounded-2xl bg-kart-offwhite" aria-label={t("Loading")} />
      )}
      {error && <p role="alert" className="mt-3 text-center text-sm font-semibold text-red-600">{t(error)}</p>}
    </Sheet>
  );
}
