"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { formatAddress } from "@/lib/store/account";
import { rupee } from "@/lib/format";
import { formatOrderDate, itemCount, type Order } from "@/lib/orders";
import { useNow } from "@/lib/store/orders";
import { isOpenStatus, type StoreStatus } from "@/lib/store/order-status";
import type { Address } from "@/lib/types";
import { ReviewRow, type AdminReview } from "./ReviewRow";
import { btnGhost, btnPrimary, Card, inputCls, PageHead, StatusPill, timeAgo } from "./ui";

type Row = { id: string; name: string | null; phone: string; createdAt: number; orders: number; spent: number; lastOrderAt: number | null; khataDue: number; note: string | null; blocked: boolean };
type List = { customers: Row[]; total: number; counts: Record<string, number> };
type Detail = {
  customer: { id: string; name: string | null; phone: string; email: string | null; wallet: number; createdAt: number; addresses: Address[] };
  stats: { orders: number; cancelled: number; spent: number; averageOrder: number };
  buysMost: { productId: number; name: string; icon: string; unit: string; qty: number }[];
  khata: { due: number; limit: number } | null;
  note: { text: string } | null;
  orders: (Order & { storeStatus: StoreStatus })[];
  blocked: { at: number; reason: string } | null;
  reviews: AdminReview[];
};

const GROUPS = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "regular", label: "Regular" },
  { key: "quiet", label: "Not seen for 30 days" },
  { key: "khata", label: "Owes khata" },
];
const PAGE = 50;

// Everyone who has logged in to the shop, with what they buy.
export function CustomersAdmin() {
  const [q, setQ] = useState("");
  const [find, setFind] = useState(""); // q, once typing stops
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState("recent");
  const [data, setData] = useState<List | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0); // goes up to load again
  const now = useNow();

  useEffect(() => {
    const timer = setTimeout(() => setFind(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const url = `/api/admin/customers?limit=${PAGE}&group=${group}&sort=${sort}${find ? `&q=${encodeURIComponent(find)}` : ""}`;
  useEffect(() => {
    let stale = false;
    void apiFetch<List>(url).then((r) => {
      if (stale) return;
      if (r.ok) setData(r.data);
      setError(r.ok ? "" : r.error);
    });
    return () => {
      stale = true;
    };
  }, [url, round]);

  const more = async () => {
    if (!data) return;
    const r = await apiFetch<List>(`${url}&offset=${data.customers.length}`);
    if (r.ok) setData({ ...r.data, customers: [...data.customers, ...r.data.customers] });
    else setError(r.error);
  };

  if (openId)
    return (
      <CustomerPage
        id={openId}
        onBack={() => {
          setOpenId(null);
          setRound((n) => n + 1);
        }}
      />
    );

  return (
    <div className="max-w-4xl">
      <PageHead title="Customers" sub="Everyone who has logged in. Open one to see their orders, add a note or stop them from ordering." />
      <div className="mb-3 flex flex-wrap gap-2">
        <input type="search" aria-label="Find a customer" placeholder="Find by phone, name or note" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} max-w-sm`} />
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)} className={`${inputCls} max-w-48`}>
          <option value="recent">Latest order first</option>
          <option value="spent">Spent most first</option>
          <option value="orders">Most orders first</option>
        </select>
      </div>
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            aria-pressed={group === g.key}
            onClick={() => setGroup(g.key)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold ${group === g.key ? "bg-kart-green text-white" : "border border-kart-line bg-white hover:border-kart-green"}`}
          >
            {g.label} {data && <span className="tabular-nums opacity-80">{data.counts[g.key]}</span>}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {!data ? (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      ) : !data.customers.length ? (
        <Card>
          <p className="py-8 text-center text-kart-muted">{find || group !== "all" ? "No customer matches." : "No customers yet. They show up here after their first login."}</p>
        </Card>
      ) : (
        <Card>
          <ul className="-my-2 divide-y divide-kart-line">
            {data.customers.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setOpenId(c.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-lg py-3 text-left hover:bg-kart-offwhite sm:px-2">
                  <span className="min-w-0 flex-1 basis-48">
                    <b className="block truncate">
                      {c.name ?? "No name yet"}
                      {c.blocked && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Blocked</span>}
                    </b>
                    <span className="text-sm text-kart-muted">
                      {c.phone}
                      {c.note && ` · 📝 ${c.note}`}
                    </span>
                  </span>
                  <span className="text-sm text-kart-muted">{c.lastOrderAt ? `Last order ${timeAgo(c.lastOrderAt, now || c.lastOrderAt)}` : "Never ordered"}</span>
                  {c.khataDue > 0 && <span className="text-sm font-bold text-red-700">Owes {rupee(c.khataDue)}</span>}
                  <span className="ml-auto w-28 text-right text-sm">
                    <b className="block text-base tabular-nums">{rupee(c.spent)}</b>
                    {c.orders} {c.orders === 1 ? "order" : "orders"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {data.customers.length < data.total && (
            <button type="button" onClick={() => void more()} className={`${btnGhost} mt-4`}>
              Show more ({data.total - data.customers.length} left)
            </button>
          )}
        </Card>
      )}
    </div>
  );
}

function CustomerPage({ id, onBack }: { id: string; onBack: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const url = `/api/admin/customers/${encodeURIComponent(id)}`;

  useEffect(() => {
    let stale = false;
    void apiFetch<Detail>(url).then((r) => {
      if (stale) return;
      if (r.ok) setD(r.data);
      setError(r.ok ? "" : r.error);
    });
    return () => {
      stale = true;
    };
  }, [url]);

  const save = async (body: object) => {
    const r = await apiFetch<Detail>(url, { method: "PATCH", body });
    if (r.ok) setD(r.data);
    setError(r.ok ? "" : r.error);
    return r.ok;
  };

  const c = d?.customer;
  return (
    <div className="max-w-4xl">
      <button type="button" onClick={onBack} className="mb-3 font-semibold text-kart-green hover:underline">
        ← All customers
      </button>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {!d || !c ? (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      ) : (
        <div className="grid gap-4">
          <PageHead
            title={c.name ?? "No name yet"}
            sub={`Customer since ${formatOrderDate(c.createdAt)}`}
            action={
              <a href={`tel:+91${c.phone}`} className={`${btnGhost} inline-flex items-center`}>
                📞 {c.phone}
              </a>
            }
          />
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Orders">
              {d.stats.orders}
              {d.stats.cancelled > 0 && <span className="text-sm font-normal text-kart-muted"> + {d.stats.cancelled} cancelled</span>}
            </Fact>
            <Fact label="Spent">{rupee(d.stats.spent)}</Fact>
            <Fact label="Wallet">{rupee(c.wallet)}</Fact>
            <Fact label="Owes on khata">{rupee(d.khata?.due ?? 0)}</Fact>
          </dl>
          <div className="grid items-start gap-4 md:grid-cols-2">
            <NoteCard key={d.note?.text ?? ""} text={d.note?.text ?? ""} save={(note) => save({ note })} />
            <BlockCard blocked={d.blocked} save={save} />
          </div>
          <Card title="Orders">
            {!d.orders.length && <p className="text-sm text-kart-muted">No orders yet.</p>}
            <ul className="divide-y divide-kart-line">
              {d.orders.map((o) => (
                <li key={o.id}>
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 py-3">
                      <span className="min-w-0 flex-1 basis-48">
                        <b>#{o.id}</b>
                        <span className="block text-sm text-kart-muted">
                          {formatOrderDate(o.placedAt)} · {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"}
                          {o.shop && ` · ${o.shop.name}`}
                        </span>
                      </span>
                      <StatusPill status={o.storeStatus} />
                      <b className="tabular-nums">{rupee(o.total)}</b>
                    </summary>
                    <div className="pb-3 text-sm">
                      <ul>
                        {o.lines.map((l) => (
                          <li key={l.productId} className="flex justify-between gap-3 py-0.5">
                            <span>
                              {l.icon} {l.name} ({l.unit}) × {l.qty}
                            </span>
                            <span className="tabular-nums">{rupee(l.price * l.qty)}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-kart-muted">
                        {o.payment} · {o.address}
                      </p>
                      {o.issues?.map((i) => (
                        <p key={i.id} className="mt-1 font-semibold text-red-700">
                          Reported: {o.lines.find((l) => l.productId === i.productId)?.name} × {i.qty} {i.kind}
                          {i.note && ` (“${i.note}”)`} · {i.status === "refunded" ? `${rupee(i.refund)} refunded` : i.status === "declined" ? "not refunded" : `${rupee(i.refund)} waiting for your answer`}
                        </p>
                      ))}
                      {(isOpenStatus(o.storeStatus) || o.issues?.some((i) => i.status === "review")) && (
                        <Link href={`/admin/orders?status=all&open=${o.id}`} className="mt-1.5 inline-block font-bold text-kart-green hover:underline">
                          Open on the Orders page
                        </Link>
                      )}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
          <div className="grid items-start gap-4 md:grid-cols-2">
            <Card title="Buys most">
              {!d.buysMost.length && <p className="text-sm text-kart-muted">Nothing yet.</p>}
              <ul className="text-sm">
                {d.buysMost.map((p) => (
                  <li key={p.productId} className="flex justify-between gap-3 py-1">
                    <span>
                      {p.icon} {p.name} ({p.unit})
                    </span>
                    <b className="tabular-nums">× {p.qty}</b>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Addresses">
              {!c.addresses.length && <p className="text-sm text-kart-muted">No saved address.</p>}
              <ul className="grid gap-2 text-sm">
                {c.addresses.map((a) => (
                  <li key={a.id}>
                    <b>{a.label}</b> · {a.name}, {a.phone}
                    <span className="block text-kart-muted">{formatAddress(a)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
          <Card title="Ratings they gave">
            {!d.reviews.length && <p className="text-sm text-kart-muted">None yet.</p>}
            <ul className="divide-y divide-kart-line">
              {d.reviews.map((r) => (
                <ReviewRow key={r.id} review={r} onChange={(n) => setD({ ...d, reviews: d.reviews.map((x) => (x.id === n.id ? n : x)) })} />
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-kart-line bg-white p-3">
      <dt className="text-sm text-kart-muted">{label}</dt>
      <dd className="text-xl font-extrabold tabular-nums">{children}</dd>
    </div>
  );
}

function NoteCard({ text, save }: { text: string; save: (note: string) => Promise<boolean> }) {
  const [note, setNote] = useState(text);
  return (
    <Card title="Your note">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void save(note.trim());
        }}
      >
        <textarea aria-label="Note about this customer" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only the store team sees this" className={`${inputCls} h-auto py-2`} />
        <button type="submit" disabled={note.trim() === text} className={`${btnPrimary} mt-2`}>
          Save note
        </button>
      </form>
    </Card>
  );
}

function BlockCard({ blocked, save }: { blocked: Detail["blocked"]; save: (body: object) => Promise<boolean> }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  if (blocked)
    return (
      <Card title="Blocked from ordering">
        <p className="text-sm">
          Since {formatOrderDate(blocked.at)}: {blocked.reason}
        </p>
        <button type="button" onClick={() => void save({ blocked: false })} className={`${btnPrimary} mt-3`}>
          Let them order again
        </button>
      </Card>
    );
  return (
    <Card title="Ordering">
      {asking ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void save({ blocked: true, reason: reason.trim() }).then((ok) => {
              if (!ok) return;
              setAsking(false);
              setReason("");
            });
          }}
        >
          <label className="block text-sm font-semibold">
            Why? The customer doesn&apos;t see this.
            <input required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: refused 3 deliveries" className={`${inputCls} mt-1`} />
          </label>
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={!reason.trim()} className="h-10 rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
              Block
            </button>
            <button type="button" onClick={() => setAsking(false)} className={btnGhost}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="text-sm text-kart-muted">This customer can place orders. If you block them they can still log in and see old orders, but not order.</p>
          <button type="button" onClick={() => setAsking(true)} className={`${btnGhost} mt-3 text-red-700`}>
            Block from ordering
          </button>
        </>
      )}
    </Card>
  );
}
