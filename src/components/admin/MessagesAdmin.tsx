"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type Text = { title: string; body: string; titleTe?: string; bodyTe?: string };
type Audience = { customers: number; phones: number; push: "firebase" | "dummy" };
type Sent = Text & { at: number; by: string; customers: number; phones: number; state: "sending" | "sent" | "failed" };
type Ready = { message: Text; audience: Audience; key: string };

const BLANK = { title: "", body: "", titleTe: "", bodyTe: "" };
const people = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "customer" : "customers"}`;

/** Write a message, look at it, then send it to every customer. */
export function MessagesAdmin() {
  const [f, setF] = useState(BLANK);
  const [ready, setReady] = useState<Ready | null>(null);
  const [data, setData] = useState<{ audience: Audience; sent: Sent[] } | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await apiFetch<{ audience: Audience; sent: Sent[] }>("/api/admin/messages");
    if (r.ok) setData(r.data);
    else setError(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  const set = (x: Partial<typeof f>) => {
    setF((s) => ({ ...s, ...x }));
    setError("");
    setNote("");
  };

  const preview = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await apiFetch<{ message: Text; audience: Audience }>("/api/admin/messages/preview", { body: f });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setError("");
    setReady({ ...r.data, key: crypto.randomUUID() });
  };
  const send = async () => {
    if (!ready) return;
    setBusy(true);
    const r = await apiFetch<{ customers: number }>("/api/admin/messages", { body: { ...ready.message, customers: ready.audience.customers, key: ready.key } });
    setBusy(false);
    if (!r.ok) {
      setError(r.status === 0 ? "No answer from the server. The message may have gone out: check the list below before trying again." : r.error);
      const now = r.extra?.audience as Audience | undefined;
      if (now) setReady({ ...ready, audience: now });
      void load();
      return;
    }
    setNote(`Sent to ${people(r.data.customers)}.`);
    setError("");
    setReady(null);
    setF(BLANK);
    void load();
  };

  return (
    <div className="max-w-4xl">
      <PageHead title="Messages" sub={data ? `Send one message to all ${people(data.audience.customers)}. You see it first, and nothing goes out until you confirm.` : "Send one message to all customers."} />
      {note && <p role="status" className="mb-4 rounded-2xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{note}</p>}
      {error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

      {ready ? (
        <Card title="Check before sending" className="mb-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Bubble label={ready.message.titleTe || ready.message.bodyTe ? "English" : "Everyone sees this"} title={ready.message.title} body={ready.message.body} />
            {(ready.message.titleTe || ready.message.bodyTe) && <Bubble label="Telugu, for customers who use Telugu" title={ready.message.titleTe || ready.message.title} body={ready.message.bodyTe || ready.message.body} />}
          </div>
          <p className="mt-4 text-sm">
            Goes to the messages page of <b>{people(ready.audience.customers)}</b>
            {ready.audience.push === "firebase" ? <> and as an alert on <b>{ready.audience.phones}</b> phones that agreed to offers.</> : ". Phone alerts are not set up yet, so customers see it when they open the shop or the app."}
          </p>
          <p className="mt-1 text-sm text-kart-muted">A sent message can&apos;t be taken back.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={busy || !ready.audience.customers} onClick={() => void send()}>{busy ? "Sending…" : `Send to ${people(ready.audience.customers)}`}</button>
            <button type="button" className={btnGhost} disabled={busy} onClick={() => { setReady(null); setError(""); }}>Change the text</button>
          </div>
        </Card>
      ) : (
        <Card title="New message" className="mb-4">
          <form onSubmit={preview} className="grid gap-3 sm:grid-cols-2">
            <Labelled label="Title" value={f.title} max={80} required onChange={(title) => set({ title })} />
            <Labelled label="Title in Telugu (optional)" value={f.titleTe} max={80} onChange={(titleTe) => set({ titleTe })} />
            <Labelled label="Message" value={f.body} max={300} area required onChange={(body) => set({ body })} />
            <Labelled label="Message in Telugu (optional)" value={f.bodyTe} max={300} area onChange={(bodyTe) => set({ bodyTe })} />
            <button type="submit" className={`${btnPrimary} justify-self-start`} disabled={busy}>Preview</button>
          </form>
        </Card>
      )}

      <Card title="Sent messages">
        {data?.sent.length === 0 && <p className="text-sm text-kart-muted">Nothing sent yet.</p>}
        <ul className="divide-y divide-kart-line">
          {data?.sent.map((m) => (
            <li key={m.at} className="py-3 text-sm">
              <p className="flex flex-wrap justify-between gap-x-3">
                <b className="break-words">{m.title}</b>
                <span className="text-xs text-kart-muted">{new Date(m.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{m.by && ` · ${m.by}`}</span>
              </p>
              <p className="break-words whitespace-pre-line text-kart-muted">{m.body}</p>
              <p className="mt-1 text-xs font-semibold text-kart-muted">
                {m.state === "failed" ? <span className="text-red-700">Stopped part way: some customers may not have it</span> : m.state === "sending" ? "Not finished yet" : `Sent to ${people(m.customers)}`}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Bubble({ label, title, body }: { label: string; title: string; body: string }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-kart-muted">{label}</p>
      <div className="flex gap-3 rounded-2xl border border-kart-line bg-kart-offwhite p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-kart-mint text-xl" aria-hidden>🏷️</span>
        <div className="min-w-0">
          <p className="font-extrabold break-words">{title}</p>
          <p className="text-sm break-words whitespace-pre-line text-kart-muted">{body}</p>
        </div>
      </div>
    </div>
  );
}

function Labelled({ label, value, max, area, required, onChange }: { label: string; value: string; max: number; area?: boolean; required?: boolean; onChange: (v: string) => void }) {
  const props = { value, maxLength: max, required, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <label className="block text-sm font-semibold">
      <span className="mb-1 flex justify-between gap-2">{label}<span className="font-normal text-kart-muted">{value.length}/{max}</span></span>
      {area ? <textarea {...props} rows={4} className={`${inputCls} h-auto py-2`} /> : <input {...props} className={inputCls} />}
    </label>
  );
}
