"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { driveBackupScript } from "@/lib/drive-backup-script";
import { useNow } from "@/lib/store/orders";
import { btnGhost, btnPrimary, Card, PageHead, timeAgo } from "./ui";

type Problem = { id: string; source: "server" | "browser"; place: string; message: string; firstAt: number; lastAt: number; count: number; solvedAt?: number };
type Backup = { possible: boolean; on: boolean; late: boolean; last: { at: number; bytes: number; rows: number } | null; photosAt: number | null };

const when = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const size = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

const Failed = ({ children }: { children: string }) => (
  <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{children}</p>
);

// What broke on the site, and whether the nightly safety copy arrived.
export function HealthAdmin() {
  return (
    <div className="max-w-4xl space-y-4">
      <PageHead title="Problems & backups" sub="What went wrong on the site, and the nightly safety copy of the shop's data." />
      <Backups />
      <Problems />
    </div>
  );
}

function Problems() {
  const [list, setList] = useState<Problem[] | null>(null);
  const [error, setError] = useState("");
  const now = useNow();
  const load = useCallback(async (solve?: { id?: string }) => {
    const r = await apiFetch<{ problems: Problem[] }>("/api/admin/problems", solve ? { body: solve } : undefined);
    if (r.ok) setList(r.data.problems);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  const open = list?.filter((p) => !p.solvedAt) ?? [];
  const solved = list?.filter((p) => p.solvedAt) ?? [];

  return (
    <Card title="Problems" action={open.length > 1 && <button type="button" className={btnGhost} onClick={() => void load({})}>Mark all as solved</button>}>
      {error && <Failed>{error}</Failed>}
      {list === null && !error && <p className="text-kart-muted">Loading…</p>}
      {list && !open.length && <p className="rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">No open problems.</p>}
      <ul className="divide-y divide-kart-line">
        {open.map((p) => (
          <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-sm font-bold break-words">{p.message}</p>
              <p className="mt-0.5 text-xs text-kart-muted break-words">
                {p.source === "server" ? "Server" : "Customer's screen"} · {p.place} · {p.count === 1 ? "once" : `${p.count} times`} · last {timeAgo(p.lastAt, now || p.lastAt)}
              </p>
            </div>
            <button type="button" className={btnGhost} onClick={() => void load({ id: p.id })}>Solved</button>
          </li>
        ))}
      </ul>
      {solved.length > 0 && <p className="mt-2 text-xs text-kart-muted">{solved.length} solved in the last 30 days. A solved problem comes back here if it happens again.</p>}
      <p className="mt-3 text-xs text-kart-muted">With backups set up, you also get an email when the site stops working or the server has a problem. To pass a problem on, copy its text to Claude.</p>
    </Card>
  );
}

function Backups() {
  const [b, setB] = useState<Backup | null>(null);
  const [script, setScript] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const now = useNow();
  const load = useCallback(async (method?: "DELETE") => {
    const r = await apiFetch<Backup>("/api/admin/backup", { method });
    if (r.ok) setB(r.data);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const make = async () => {
    if (b?.on && !confirm("Backups are already on. A new script stops the old one's backups, so delete the old script in Google too. Go on?")) return;
    const r = await apiFetch<{ key: string; site: string }>("/api/admin/backup", { method: "POST" });
    if (!r.ok) return setError(r.error);
    setError("");
    setCopied(false);
    setScript(driveBackupScript(r.data.site, r.data.key));
    void load();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Tap the script below, select all of it and copy it.");
    }
  };

  return (
    <Card title="Nightly backup">
      {error && <Failed>{error}</Failed>}
      {!b && !error && <p className="text-kart-muted">Loading…</p>}
      {b && !b.possible && <p className="text-sm text-kart-muted">This copy of the site has no database, so there is nothing to back up.</p>}
      {b?.possible && (
        <>
          {b.last && !b.late && (
            <p className="rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">
              Last safe copy: {when(b.last.at)} ({timeAgo(b.last.at, now || b.last.at)}). {b.last.rows.toLocaleString("en-IN")} records, {size(b.last.bytes)}, checked after saving.
            </p>
          )}
          {b.late && <Failed>{b.last ? `No safe copy since ${when(b.last.at)}. Open script.google.com and run “start” again.` : "Backups were set up, but no copy has arrived. Open script.google.com and run “start”."}</Failed>}
          {!b.on && <p className="rounded-xl bg-kart-warn/15 p-3 text-sm font-semibold text-[#8a5a00]">Backups are {b.last ? "stopped" : "not set up yet"}. If the database is lost, the shop&apos;s orders, customers and khata are lost too.</p>}
          {b.on && !b.last && !b.late && <p className="rounded-xl bg-kart-warn/15 p-3 text-sm font-semibold text-[#8a5a00]">Waiting for the first copy. Finish the steps below.</p>}
          {!script && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className={b.on ? btnGhost : btnPrimary} onClick={() => void make()}>{b.on ? "Set up again" : "Set up backups"}</button>
              {b.on && (
                <button type="button" className={btnGhost} onClick={() => confirm("Stop the nightly backups?") && void load("DELETE")}>
                  Stop backups
                </button>
              )}
              {b.last && <button type="button" className={btnGhost} onClick={() => void load()}>Check again</button>}
            </div>
          )}
          {script && (
            <div className="mt-4">
              <p className="text-sm text-kart-muted">Do this once, on a computer. The copies go to your own Google Drive, so only you can open them. Copies older than 30 days are removed. The script also looks at the site every 10 minutes and emails you when something is wrong.</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                <li><button type="button" className={btnPrimary} onClick={() => void copy()}>{copied ? "Copied ✓" : "Copy the script"}</button></li>
                <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer" className="font-bold text-kart-green-dark underline">a new Google script</a> and sign in with your Google account.</li>
                <li>Delete the few lines already there, paste the script, and press the save button (💾).</li>
                <li>Choose <b>start</b> in the list next to <b>Debug</b>, then press <b>Run</b>.</li>
                <li>Google asks for permission. Press <b>Review permissions</b> and choose your account. Google warns that it hasn&apos;t checked this app, because it is your own script: press <b>Advanced</b>, then <b>Go to Untitled project</b>, and allow it.</li>
                <li>Wait until it says “Done”, then come back and press <button type="button" className="font-bold text-kart-green-dark underline" onClick={() => void load()}>check the backup</button>.</li>
              </ol>
              <label className="mt-3 block text-xs font-semibold text-kart-muted">
                The script. It holds a secret key and is shown only now, so don&apos;t send it to anyone.
                <textarea readOnly value={script} rows={5} onFocus={(e) => e.target.select()} className="mt-1 w-full rounded-lg border border-kart-line bg-kart-offwhite p-2 font-mono text-[11px] text-kart-ink" />
              </label>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
