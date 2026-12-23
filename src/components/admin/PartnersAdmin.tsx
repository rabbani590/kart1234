"use client";

// Stores, restaurants and riders who registered in the Partner app: look at their papers,
// then approve, ask for a correction, or reject.
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AreaPicker, useStores, type Area } from "@/components/admin/StoresAdmin";
import { apiFetch } from "@/lib/backend";
import { VEHICLES, type PaperKind } from "@/lib/partners";
import { kindInfo, LICENCE_NAME, type ShopKind } from "@/lib/shops";
import { hourLabel } from "@/lib/store-rules";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type Status = "submitted" | "changes" | "approved" | "rejected";
type Application = {
  id: string;
  phone: string;
  phoneChecked: boolean;
  role: "store" | "rider";
  status: Status;
  message: string;
  details: {
    name?: string; kind?: ShopKind; shopName?: string; about?: string; address?: string; homeAreaId?: string; lat?: number; lng?: number; shopPhone?: string;
    openHour?: number; closeHour?: number; licence?: string; legalName?: string; pharmacist?: string;
    vehicleType?: keyof typeof VEHICLES; vehicle?: string; drivingLicence?: string;
    payout?: { upi?: string; holder?: string; account?: string; ifsc?: string };
  };
  papers: { kind: PaperKind; label: string; required: boolean; sent: boolean; version: string }[];
  areaName: string;
  resultId: string | null;
  submittedAt: number | null;
  log: { at: number; by: string; what: string }[];
};
type Loaded = { applications: Application[]; counts: Record<Status | "draft", number> };

const TABS: { key: Status; label: string; empty: string }[] = [
  { key: "submitted", label: "To check", empty: "Nobody is waiting. New registrations from the Partner app show up here." },
  { key: "changes", label: "Correcting", empty: "Nobody is correcting their registration." },
  { key: "approved", label: "Approved", empty: "Nobody is approved yet." },
  { key: "rejected", label: "Rejected", empty: "Nobody was rejected." },
];
const when = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function PartnersAdmin() {
  const [tab, setTab] = useState<Status>("submitted");
  const [state, setState] = useState<{ tab: Status; data: Loaded } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<ReactNode>(null);
  const { data: stores, load: loadStores } = useStores();
  const load = useCallback(async () => {
    const r = await apiFetch<Loaded>(`/api/admin/partners?status=${tab}`);
    if (r.ok) setState({ tab, data: r.data });
    setError(r.ok ? "" : r.error);
  }, [tab]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const counts = state?.data.counts;
  const list = state?.tab === tab ? state.data.applications : null;
  return (
    <div className="max-w-4xl">
      <PageHead title="Registrations" sub="Shops, restaurants and riders register in the Partner app. They can log in only after you approve them here." />
      <Closings />
      <div role="tablist" aria-label="Registrations" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setNotice(null);
            }}
            className={`rounded-full border px-4 py-2 text-sm font-bold ${tab === t.key ? "border-kart-green bg-kart-green text-white" : "border-kart-line bg-white hover:border-kart-green"}`}
          >
            {t.label}{counts?.[t.key] ? ` · ${counts[t.key]}` : ""}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {notice && <div role="status" className="mb-4 rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{notice}</div>}
      {!list && !error && <p className="text-kart-muted">Loading…</p>}
      {list?.length === 0 && <p className="rounded-2xl border border-kart-line bg-white p-6 text-center text-kart-muted">{TABS.find((t) => t.key === tab)!.empty}</p>}
      <div className="space-y-4">
        {list?.map((a) => (
          <ApplicationCard
            key={a.id}
            a={a}
            areas={stores?.areas ?? []}
            shops={stores ? [stores.mainStore, ...stores.stores.filter((s) => s.active)] : []}
            done={async (text) => {
              setNotice(text);
              await Promise.all([load(), loadStores()]);
            }}
          />
        ))}
      </div>
      {!!counts?.draft && <p className="mt-6 text-sm text-kart-muted">{counts.draft === 1 ? "1 more person has" : `${counts.draft} more people have`} started a registration but not sent it yet. You see it when they send it.</p>}
    </div>
  );
}

type Closing = { id: string; role: "rider" | "store"; ref: string; name: string; phone: string; at: number; blocker: string; due: number };

/** Riders and shops who asked in the app to have their account deleted. Hidden while nobody has. */
function Closings() {
  const [list, setList] = useState<Closing[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<{ closings: Closing[] }>("/api/admin/partners/closings");
    if (r.ok) setList(r.data.closings);
    else setError(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  const remove = async (x: Closing) => {
    const unpaid = x.due > 0 ? ` You still owe them ₹${x.due}. Pay it first: their bank details are deleted too.` : x.due < 0 ? ` They still owe you ₹${-x.due}.` : "";
    if (!window.confirm(`Delete the account of ${x.name}?${unpaid} Their login, personal details and papers are deleted for good. Order records stay.`)) return;
    const r = await apiFetch(`/api/admin/partners/closings/${x.id}`, { method: "DELETE" });
    setError(r.ok ? "" : r.error);
    await load();
  };
  if (!list.length && !error) return null;
  return (
    <div className="mb-6">
      <Card title="Asked to delete their account">
        <p className="mb-3 text-sm text-kart-muted">Settle the money, then delete. We promise to do this within 30 days.</p>
        <ul className="space-y-3">
          {list.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-kart-offwhite p-3 text-sm">
              <div className="min-w-48 flex-1">
                <p className="font-bold">{x.role === "store" ? "🏪" : "🛵"} {x.name} ({x.ref})</p>
                <p>
                  <a href={`tel:+91${x.phone}`} className="text-kart-green hover:underline">{x.phone}</a>, asked {when(x.at)}
                </p>
                {x.due !== 0 && <p className="font-semibold">{x.due > 0 ? `You still owe them ₹${x.due}` : `They still owe you ₹${-x.due}`}</p>}
                {x.blocker && <p className="font-semibold text-red-700">{x.blocker}</p>}
              </div>
              <button type="button" className={btnGhost} disabled={!!x.blocker} onClick={() => remove(x)}>Delete account</button>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
      </Card>
    </div>
  );
}

function ApplicationCard({ a, areas, shops, done }: { a: Application; areas: Area[]; shops: { id: string; name: string }[]; done: (notice: ReactNode) => Promise<void> }) {
  const d = a.details;
  const kind = d.kind ? kindInfo(d.kind) : null;
  const store = a.role === "store";
  const [ask, setAsk] = useState<"approve" | "changes" | "reject" | null>(null);
  const [error, setError] = useState("");
  const title = store ? `${kind?.icon ?? "🏪"} ${d.shopName}` : `🛵 ${d.name}`;

  const decide = async (body: Record<string, unknown>) => {
    const r = await apiFetch<{ application: Application }>(`/api/admin/partners/${a.id}/decision`, { body });
    if (!r.ok) return setError(r.error);
    setError("");
    const text = tellThem(r.data.application);
    await done(
      <>
        {r.data.application.status === "approved"
          ? store
            ? <>{d.shopName} is approved as {r.data.application.resultId}. See what is left on <Link href="/admin/shops" className="underline">Local shops</Link>.</>
            : <>{d.name} is approved. Rider ID: {r.data.application.resultId}.</>
          : "Saved. They see your message in the app."}{" "}
        <a href={`https://wa.me/91${a.phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="underline">Tell them on WhatsApp</a>
      </>,
    );
  };
  const remove = async () => {
    const warn = a.status === "approved" ? "Their papers and bank details are deleted for good. Their login keeps working." : "The form and all papers are deleted for good.";
    if (!window.confirm(`Delete this registration of ${d.name}? ${warn}`)) return;
    const r = await apiFetch(`/api/admin/partners/${a.id}`, { method: "DELETE" });
    if (!r.ok) return setError(r.error);
    await done("Deleted.");
  };

  return (
    <Card title={title} action={<span className="text-xs text-kart-muted">{a.submittedAt ? `Sent ${when(a.submittedAt)}` : ""}</span>}>
      {!a.phoneChecked && a.status === "submitted" && (
        <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <b>Call this number before you approve.</b> Login codes are still shown on screen instead of sent by SMS, so the number isn&apos;t proven to be theirs.
        </p>
      )}
      {a.message && <p className="mb-3 rounded-xl bg-kart-offwhite p-3 text-sm"><b>Your message:</b> {a.message}</p>}
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Line label={store ? "Owner" : "Name"}>{d.name}</Line>
        <Line label="Mobile"><a href={`tel:+91${a.phone}`} className="text-kart-green hover:underline">{a.phone}</a></Line>
        <Line label={store ? "Shop is in" : "Lives in"}>{a.areaName}</Line>
        {store ? (
          <>
            <Line label="Type">{kind?.name}</Line>
            <Line label="Shop phone">{d.shopPhone}</Line>
            <Line label="Hours">{d.openHour === d.closeHour ? "open all day" : `${hourLabel(d.openHour!)} to ${hourLabel(d.closeHour!)}`}</Line>
            {kind?.licence && <Line label={LICENCE_NAME[kind.licence]}>{d.licence}</Line>}
            {d.legalName && <Line label="Name on the licence">{d.legalName}</Line>}
            {d.pharmacist && <Line label="Pharmacist">{d.pharmacist}</Line>}
            <Line label="Address" wide>
              {d.address}{" "}
              {d.lat !== undefined && <a href={`https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`} target="_blank" rel="noopener noreferrer" className="text-kart-green hover:underline">See on map</a>}
            </Line>
            {d.about && <Line label="About" wide>{d.about}</Line>}
          </>
        ) : (
          <>
            <Line label="Rides">{d.vehicleType && VEHICLES[d.vehicleType]}{d.vehicle && `, ${d.vehicle}`}</Line>
            {d.drivingLicence && <Line label="Driving licence">{d.drivingLicence}</Line>}
          </>
        )}
        {d.payout?.upi && <Line label="UPI ID">{d.payout.upi}</Line>}
        {d.payout?.account && <Line label="Bank account" wide>{d.payout.holder}, {d.payout.account}, {d.payout.ifsc}</Line>}
      </dl>

      <ul className="mt-4 flex flex-wrap gap-3">
        {a.papers.filter((p) => p.sent).map((p) => {
          const src = `/api/admin/partners/${a.id}/papers/${p.kind}?v=${p.version}`;
          return (
            <li key={p.kind} className="w-32 text-xs font-semibold">
              <a href={src} target="_blank" rel="noopener noreferrer" className="block hover:underline">
                {/* eslint-disable-next-line @next/next/no-img-element -- private picture, sent only to the admin */}
                <img src={src} alt={p.label} className="mb-1 h-24 w-32 rounded-lg border border-kart-line bg-kart-offwhite object-cover" />
                {p.label}
              </a>
            </li>
          );
        })}
      </ul>

      {ask === "approve" && <Approve a={a} areas={areas} shops={shops} onSend={(body) => decide({ action: "approve", ...body })} onCancel={() => setAsk(null)} />}
      {(ask === "changes" || ask === "reject") && <Message key={ask} reject={ask === "reject"} onSend={(message) => decide({ action: ask, message })} onCancel={() => setAsk(null)} />}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
      {!ask && (
        <div className="mt-4 flex flex-wrap gap-2">
          {a.status === "submitted" && (
            <>
              <button type="button" className={btnPrimary} onClick={() => setAsk("approve")}>Approve</button>
              <button type="button" className={btnGhost} onClick={() => setAsk("changes")}>Ask for a correction</button>
              <button type="button" className={btnGhost} onClick={() => setAsk("reject")}>Reject</button>
            </>
          )}
          {a.status === "rejected" && <button type="button" className={btnGhost} onClick={() => setAsk("changes")}>Let them try again</button>}
          {a.status !== "submitted" && <button type="button" className={btnGhost} onClick={remove}>{a.status === "approved" ? "Delete papers" : "Delete"}</button>}
        </div>
      )}
      <details className="mt-3 text-xs text-kart-muted">
        <summary className="cursor-pointer font-semibold">History</summary>
        <ul className="mt-1 space-y-0.5">{a.log.map((l, i) => <li key={i}>{when(l.at)}: {l.what} ({l.by === "applicant" ? "them" : l.by})</li>)}</ul>
      </details>
    </Card>
  );
}

const tellThem = (a: Application) =>
  a.status === "approved"
    ? a.role === "store"
      ? `Pakkinti Basket: ${a.details.shopName} is approved. Open the Partner app and log in as a store with your phone number and the password you chose.`
      : `Pakkinti Basket: you are approved as a rider. Open the Partner app and log in as a rider with your phone number (or rider ID ${a.resultId}) and the PIN you chose.`
    : a.status === "changes"
      ? `Pakkinti Basket: please correct your registration in the Partner app. ${a.message}`
      : `Pakkinti Basket: we could not approve your registration. ${a.message}`;

function Approve({ a, areas, shops, onSend, onCancel }: { a: Application; areas: Area[]; shops: { id: string; name: string }[]; onSend: (body: Record<string, unknown>) => Promise<unknown>; onCancel: () => void }) {
  const home = areas.find((x) => x.id === a.details.homeAreaId);
  const [areaIds, setAreaIds] = useState<string[]>(() => (home ? areas.filter((x) => x.mandal === home.mandal).map((x) => x.id) : [a.details.homeAreaId!]));
  const [checked, setChecked] = useState(false);
  const [storeId, setStoreId] = useState("main");
  const [busy, setBusy] = useState(false);
  const licence = a.details.kind ? kindInfo(a.details.kind)!.licence : null;
  const store = a.role === "store";
  return (
    <form
      className="mt-4 space-y-3 rounded-xl bg-kart-offwhite p-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSend(store ? { areaIds, checked } : { storeId });
        setBusy(false);
      }}
    >
      {store && (
        <>
          <div>
            <p className="mb-2 font-bold">Delivers to</p>
            <AreaPicker areas={areas} value={areaIds} onChange={setAreaIds} shared />
          </div>
          {licence && (
            <label className="flex items-start gap-2 font-semibold">
              <input type="checkbox" className="mt-0.5 size-4 accent-kart-green" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <span>
                I checked the {LICENCE_NAME[licence]} and the name on it
                {licence === "food" && <> on <a href="https://foscos.fssai.gov.in" target="_blank" rel="noopener noreferrer" className="text-kart-green underline">the FSSAI site</a></>}
                . <span className="font-normal text-kart-muted">Without this the owner can log in and add items, but customers don&apos;t see the shop.</span>
              </span>
            </label>
          )}
        </>
      )}
      {!store && (
        <label className="block font-semibold">
          Delivers for
          <select className={`${inputCls} mt-1`} value={storeId} onChange={(e) => setStoreId(e.target.value)}>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      )}
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={busy || (store && !areaIds.length)}>{busy ? "Approving…" : store ? "Approve shop" : "Approve rider"}</button>
        <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Message({ reject, onSend, onCancel }: { reject: boolean; onSend: (message: string) => Promise<unknown>; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-4 space-y-3 rounded-xl bg-kart-offwhite p-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSend(text);
        setBusy(false);
      }}
    >
      <label className="block font-semibold">
        {reject ? "Why not? They see this." : "What should they correct? They see this."}
        <textarea required maxLength={500} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={reject ? "" : "The licence photo is not clear. Please take it again in daylight."} className={`${inputCls} mt-1 h-auto py-2`} />
      </label>
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={busy || !text.trim()}>{busy ? "Sending…" : reject ? "Reject" : "Send"}</button>
        <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Line({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <dt className="inline text-kart-muted">{label}: </dt>
      <dd className="inline font-semibold break-words">{children}</dd>
    </div>
  );
}
