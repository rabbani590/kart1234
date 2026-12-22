"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, GhostButton, Loading, PageTitle, PrimaryButton } from "@/components/account/ui";
import { accountFetch } from "@/lib/account-fetch";
import { canWrite, COMPLAINT_STATUS_LABEL, COMPLAINT_TEXT_MAX, COMPLAINT_TOPICS, topicOf, type Complaint, type ComplaintStatus } from "@/lib/complaints";
import { dateTime } from "@/lib/format-date";
import { useT } from "@/lib/i18n";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { Messages } from "./Messages";
import { PhotoPicker } from "./PhotoPicker";

const HOME = "/account/complaints";
const REFRESH_MS = 20_000;

const TONE: Record<ComplaintStatus, string> = {
  open: "bg-amber-100 text-amber-900",
  answered: "bg-kart-mint text-kart-green-dark",
  closed: "bg-kart-offwhite text-kart-muted",
};

function StatusTag({ status }: { status: ComplaintStatus }) {
  const t = useT();
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${TONE[status]}`}>{t(COMPLAINT_STATUS_LABEL[status])}</span>;
}

// /account/complaints: the list; ?new=1 or ?order=<id>: write one; ?id=<id>: the conversation.
export function ComplaintsView() {
  const t = useT();
  const q = useSearchParams();
  const phone = useUser((s) => s.user?.phone);
  const id = q.get("id");
  const order = q.get("order");
  if (!phone)
    return (
      <EmptyState icon="💬" title="Tell us what went wrong">
        <p>{t("Please log in to continue.")}</p>
        <PrimaryButton type="button" onClick={() => useUser.getState().setLoginOpen(true)} className="mt-4">
          {t("Login")}
        </PrimaryButton>
      </EmptyState>
    );
  if (id) return <Conversation key={id + phone} id={id} />;
  if (order || q.get("new")) return <NewComplaint orderId={order} />;
  return <ComplaintList key={phone} />;
}

function ComplaintList() {
  const t = useT();
  const [list, setList] = useState<Complaint[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let gone = false;
    void accountFetch<{ complaints: Complaint[] }>("/api/me/complaints").then((r) => {
      if (gone) return;
      if (r.ok) setList(r.data.complaints);
      else setError(r.error);
    });
    return () => {
      gone = true;
    };
  }, []);

  return (
    <div>
      <PageTitle
        action={
          list?.length ? (
            <Link href={`${HOME}?new=1`} className="shrink-0 rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark">
              {t("New complaint")}
            </Link>
          ) : undefined
        }
      >
        {t("Complaints")}
      </PageTitle>
      {error && <p role="alert" className="rounded-2xl bg-kart-offwhite px-4 py-8 text-center text-kart-muted">{t(error)}</p>}
      {!list && !error && <Loading />}
      {list?.length === 0 && (
        <EmptyState icon="💬" title="No complaints">
          <p>{t("If something went wrong, write to us and add photos. We answer here.")}</p>
          <Link href={`${HOME}?new=1`} className="mt-4 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
            {t("Write a complaint")}
          </Link>
        </EmptyState>
      )}
      <ul className="grid gap-3">
        {list?.map((c) => {
          const topic = topicOf(c.topic);
          return (
            <li key={c.id}>
              <Link href={`${HOME}?id=${c.id}`} className={`flex items-start gap-3 rounded-2xl border bg-white p-4 hover:bg-kart-offwhite ${c.unread ? "border-kart-green" : "border-kart-line"}`}>
                <span className="text-2xl" aria-hidden>{topic.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <b>{t(topic.label)}</b>
                    <StatusTag status={c.status} />
                  </span>
                  <span className={`mt-1 line-clamp-2 text-sm break-words ${c.unread ? "font-bold" : "text-kart-muted"}`}>{c.messages.at(-1)?.text}</span>
                  <span className="mt-1 block text-xs text-kart-muted">
                    #{c.id} · {dateTime(c.updatedAt)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const boxCls = "mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line bg-white px-3.5 py-2.5 text-base font-normal outline-none focus:border-kart-green";

function NewComplaint({ orderId }: { orderId: string | null }) {
  const t = useT();
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!topic) return setError(t("Pick what it is about."));
    if (!text.trim()) return setError(t("Write what happened."));
    setBusy(true);
    setError("");
    const r = await accountFetch<{ complaint: Complaint }>("/api/me/complaints", { body: { topic, text, photos, ...(orderId ? { orderId } : {}) } });
    setBusy(false);
    if (r.ok) router.replace(`${HOME}?id=${r.data.complaint.id}`);
    else setError(t(r.error));
  };

  return (
    <form onSubmit={send} className="max-w-xl">
      <PageTitle>{t("What went wrong?")}</PageTitle>
      {orderId && <p className="mb-3 rounded-xl bg-kart-mint px-3.5 py-2.5 text-sm font-semibold">{t("About order")} #{orderId}</p>}
      <fieldset>
        <legend className="text-sm font-bold">{t("What is it about?")}</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
          {COMPLAINT_TOPICS.map((x) => (
            <label
              key={x.id}
              className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3 py-2 text-sm font-semibold focus-within:outline-2 focus-within:outline-kart-green ${topic === x.id ? "border-kart-green bg-kart-mint" : "border-kart-line bg-white"}`}
            >
              <input type="radio" name="topic" checked={topic === x.id} onChange={() => setTopic(x.id)} className="sr-only" />
              <span className="text-xl" aria-hidden>{x.icon}</span>
              {t(x.label)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 block text-sm font-bold">
        {t("Tell us what happened")}
        <textarea value={text} rows={5} maxLength={COMPLAINT_TEXT_MAX} onChange={(e) => setText(e.target.value)} className={boxCls} />
      </label>
      <p className="mt-3 mb-2 text-sm font-bold">{t("Photos (optional)")}</p>
      <PhotoPicker photos={photos} onChange={setPhotos} />
      <p className="mt-2 text-xs text-kart-muted">{t("Only you and the Pakkinti Basket team can see your photos.")}</p>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      <PrimaryButton type="submit" disabled={busy} className="mt-4 w-full">
        {busy ? t("Sending…") : t("Send complaint")}
      </PrimaryButton>
      <Link href={HOME} className="mt-3 block py-2 text-center text-sm font-bold text-kart-green-dark">{t("My complaints")}</Link>
    </form>
  );
}

function Conversation({ id }: { id: string }) {
  const t = useT();
  const now = useNow();
  const [c, setC] = useState<Complaint | null>(null);
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/me/complaints/${encodeURIComponent(id)}`;

  // New messages show up by themselves while the page is open.
  useEffect(() => {
    let gone = false;
    const load = () =>
      void accountFetch<{ complaint: Complaint }>(path).then((r) => {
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

  const send = async (body: object) => {
    setBusy(true);
    setError("");
    const r = await accountFetch<{ complaint: Complaint }>(path, { body });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setC(r.data.complaint);
    setText("");
    setPhotos([]);
  };

  const back = <Link href={HOME} className="inline-block py-2 text-sm font-bold text-kart-green-dark">← {t("My complaints")}</Link>;
  if (!c)
    return error ? (
      <EmptyState icon="💬" title={error}>{back}</EmptyState>
    ) : (
      <Loading />
    );
  const topic = topicOf(c.topic);

  return (
    <div className="max-w-xl">
      {back}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold">
            <span aria-hidden>{topic.icon}</span> {t(topic.label)}
          </h1>
          <p className="text-sm text-kart-muted">
            #{c.id}
            {c.orderId && (
              <>
                {" · "}
                <Link href={`/account/orders/${c.orderId}`} className="font-semibold text-kart-green-dark underline">
                  {t("Order")} #{c.orderId}
                </Link>
              </>
            )}
          </p>
        </div>
        <StatusTag status={c.status} />
      </div>

      <div className="rounded-3xl bg-kart-offwhite p-3 sm:p-4" aria-live="polite">
        <Messages list={c.messages} me="customer" photoPath="/api/me/photos" />
        {c.status === "open" && <p className="mt-3 text-center text-sm text-kart-muted">{t("We got your message. Our reply will show here and in your notifications.")}</p>}
        {c.status === "closed" && <p className="mt-3 text-center text-sm text-kart-muted">{t("This complaint is closed.")}</p>}
      </div>

      {canWrite(c, now || c.updatedAt) && (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() && !busy) void send({ text, photos });
          }}
        >
          <label className="block text-sm font-bold">
            {c.status === "closed" ? t("Still not solved? Write to us again") : t("Your message")}
            <textarea value={text} rows={3} maxLength={COMPLAINT_TEXT_MAX} onChange={(e) => setText(e.target.value)} className={boxCls} />
          </label>
          <div className="mt-2.5">
            <PhotoPicker photos={photos} onChange={setPhotos} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <PrimaryButton type="submit" disabled={busy || !text.trim()} className="flex-1">
              {busy ? t("Sending…") : t("Send")}
            </PrimaryButton>
            {c.status !== "closed" && (
              <GhostButton type="button" disabled={busy} onClick={() => void send({ close: true })} className="min-h-12">
                {t("My problem is solved")}
              </GhostButton>
            )}
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{t(error)}</p>}
    </div>
  );
}
