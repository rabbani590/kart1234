"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Messages } from "@/components/complaints/Messages";
import { apiFetch } from "@/lib/backend";
import { COMPLAINT_TEXT_MAX, topicOf, type Complaint, type ComplaintStatus } from "@/lib/complaints";
import { useNow } from "@/lib/store/orders";
import { btnGhost, btnPrimary, Card, inputFit, PageHead, timeAgo } from "./ui";

type AdminComplaint = Complaint & { storeId: string | null; customer: { id: string; name: string | null; phone: string } };
type Counts = Record<ComplaintStatus, number>;

const TABS: { id: ComplaintStatus; label: string }[] = [
  { id: "open", label: "To answer" },
  { id: "answered", label: "Answered" },
  { id: "closed", label: "Closed" },
];
const REFRESH_MS = 20_000;
const ANSWERED = "complaint-answered"; // tells the menu to count again

/** How many complaints wait for an answer, for the menu. */
export function useOpenComplaints(on: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      void apiFetch<{ counts: Counts }>("/api/admin/complaints?status=open&limit=1").then((r) => r.ok && setN(r.data.counts.open));
    };
    load();
    const timer = setInterval(load, 60_000);
    window.addEventListener(ANSWERED, load);
    return () => {
      clearInterval(timer);
      window.removeEventListener(ANSWERED, load);
    };
  }, [on]);
  return n;
}

// ?id=<id> opens one, ?userId=<id> shows one customer's.
export function ComplaintsAdmin() {
  const q = useSearchParams();
  const router = useRouter();
  const id = q.get("id");
  const userId = q.get("userId");
  const [tab, setTab] = useState<ComplaintStatus>("open");
  const [data, setData] = useState<{ complaints: AdminComplaint[]; counts: Counts } | null>(null);
  const [error, setError] = useState("");
  const now = useNow();
  const path = `/api/admin/complaints?${userId ? `userId=${encodeURIComponent(userId)}` : `status=${tab}`}`;

  useEffect(() => {
    let gone = false;
    const load = () =>
      void apiFetch<{ complaints: AdminComplaint[]; counts: Counts }>(path).then((r) => {
        if (gone) return;
        setError(r.ok ? "" : r.error);
        if (r.ok) setData(r.data);
      });
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [path, id]);

  if (id) return <Answer key={id} id={id} onBack={() => router.push("/admin/complaints")} />;

  return (
    <>
      <PageHead title="Complaints" sub="What customers wrote to you. They see your answer in the app and get a notification." />
      {userId ? (
        <p className="mb-3 text-sm">
          One customer&apos;s complaints. <Link href="/admin/complaints" className="font-bold text-kart-green-dark underline">Show all</Link>
        </p>
      ) : (
        <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)} className={tab === t.id ? btnPrimary : btnGhost}>
              {t.label} ({data?.counts[t.id] ?? 0})
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-red-700">{error}</p>}
      {!data && !error && <p className="text-kart-muted">Loading…</p>}
      {data?.complaints.length === 0 && <Card><p className="py-6 text-center text-kart-muted">Nothing here.</p></Card>}
      <ul className="grid gap-2.5">
        {data?.complaints.map((c) => {
          const photos = c.messages.reduce((n, m) => n + m.photos.length, 0);
          return (
            <li key={c.id}>
              <Link href={`/admin/complaints?id=${c.id}`} className="flex items-start gap-3 rounded-2xl border border-kart-line bg-white p-4 shadow-kart hover:bg-kart-offwhite">
                <span className="text-2xl" aria-hidden>{topicOf(c.topic).icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap justify-between gap-x-3">
                    <b>{c.customer.name || `+91 ${c.customer.phone}`}</b>
                    <span className="text-xs text-kart-muted">{now ? timeAgo(c.updatedAt, now) : ""}</span>
                  </span>
                  <span className="block text-xs font-semibold text-kart-muted">
                    {topicOf(c.topic).label}
                    {c.orderId ? ` · order #${c.orderId}` : ""}
                    {photos ? ` · ${photos} photo${photos > 1 ? "s" : ""}` : ""}
                    {userId ? ` · ${TABS.find((t) => t.id === c.status)?.label}` : ""}
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm break-words">{c.messages.at(-1)?.text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Answer({ id, onBack }: { id: string; onBack: () => void }) {
  const [c, setC] = useState<AdminComplaint | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/admin/complaints/${encodeURIComponent(id)}`;

  // New messages show up by themselves while the page is open.
  useEffect(() => {
    let gone = false;
    const load = () =>
      void apiFetch<{ complaint: AdminComplaint }>(path).then((r) => {
        if (gone) return;
        if (!r.ok) return setError((e) => e || r.error);
        setC((cur) => (cur && cur.updatedAt > r.data.complaint.updatedAt ? cur : r.data.complaint));
      });
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [path]);

  const send = async (close: boolean) => {
    if (busy || (!close && !text.trim())) return;
    setBusy(true);
    const r = await apiFetch<{ complaint: AdminComplaint }>(path, { body: { text, close } });
    setBusy(false);
    setError(r.ok ? "" : r.error);
    if (!r.ok) return;
    setC(r.data.complaint);
    setText("");
    window.dispatchEvent(new Event(ANSWERED));
  };

  const back = <button type="button" onClick={onBack} className="mb-3 py-1 text-sm font-bold text-kart-green-dark hover:underline">← All complaints</button>;
  if (!c) return <>{back}<p className="text-kart-muted">{error || "Loading…"}</p></>;
  return (
    <div className="max-w-2xl">
      {back}
      <PageHead title={topicOf(c.topic).label} sub={`#${c.id} · ${TABS.find((t) => t.id === c.status)?.label}`} />
      <Card className="mb-4">
        <p className="font-bold">{c.customer.name || "Customer"}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a href={`tel:+91${c.customer.phone}`} className="py-1 font-semibold text-kart-green-dark underline">+91 {c.customer.phone}</a>
          {c.orderId && <Link href={`/admin/orders?open=${c.orderId}`} className="py-1 font-semibold text-kart-green-dark underline">Order #{c.orderId}</Link>}
          <Link href={`/admin/complaints?userId=${encodeURIComponent(c.customer.id)}`} className="py-1 font-semibold text-kart-green-dark underline">All from this customer</Link>
        </p>
      </Card>
      <div className="rounded-2xl bg-kart-offwhite">
        <Messages list={c.messages} me="store" photoPath="/api/admin/photos" />
      </div>
      <form
        className="mt-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void send(false);
        }}
      >
        <label className="block text-sm font-bold">
          Your answer
          <textarea value={text} rows={4} maxLength={COMPLAINT_TEXT_MAX} onChange={(e) => setText(e.target.value)} className={`${inputFit} mt-1 h-auto w-full py-2 text-base font-normal`} />
        </label>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !text.trim()} className={btnPrimary}>Send answer</button>
          {(c.status !== "closed" || text.trim()) && (
            <button type="button" disabled={busy} onClick={() => void send(true)} className={btnGhost}>
              {text.trim() ? "Send and close" : "Close without answering"}
            </button>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      </form>
    </div>
  );
}
