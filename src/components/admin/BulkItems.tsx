"use client";

// Many items of one local shop at once: an Excel or CSV file, or a pasted menu. Shows what will
// happen first, and saves only after a yes.
import { useState } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import type { BulkRow } from "@/server/bulk";
import { btnGhost, btnPrimary, inputCls } from "./ui";

type Answer = { added: number; updated: number; same: number; errors: number; rows: BulkRow[] };
type Source = { text: string } | { file: string; name: string };

const LABEL = { add: "New", update: "Change", same: "No change", error: "Skipped" };
const STYLE = { add: "bg-kart-mint text-kart-green-dark", update: "bg-sky-100 text-sky-800", same: "bg-kart-offwhite text-kart-muted", error: "bg-red-50 text-red-700" };

const base64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

export function BulkItems({ url, kind, onSaved, onClose }: { url: string; kind: string; onSaved: () => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (from: Source, dryRun: boolean) => {
    setBusy(true);
    setSaved("");
    const body = "file" in from ? { file: from.file } : { text: from.text };
    const r = await apiFetch<Answer>(`${url}/bulk`, { method: "POST", body: { ...body, dryRun, ...(kind === "medical" ? { rx: false } : {}) } });
    setBusy(false);
    setError(r.ok ? "" : r.error);
    if (!r.ok) return setAnswer(null);
    if (dryRun) {
      setSource(from);
      return setAnswer(r.data);
    }
    setAnswer(null);
    setSource(null);
    setText("");
    setSaved(`Saved. ${r.data.added} added, ${r.data.updated} changed${r.data.errors ? `, ${r.data.errors} skipped` : ""}.`);
    await onSaved();
  };
  const download = async () => {
    const r = await apiFetch<{ name: string; csv: string }>(`${url}/export`);
    if (!r.ok) return setError(r.error);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([r.data.csv], { type: "text/csv" }));
    link.download = r.data.name;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const todo = answer ? answer.added + answer.updated : 0;

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-kart-offwhite p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold">Add or change many items</h4>
        <button type="button" className={btnGhost} onClick={onClose}>Close</button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
      {saved && <p role="status" className="text-sm font-semibold text-kart-green-dark">{saved}</p>}
      {!answer && (
        <>
          <label className="block text-sm font-semibold">
            Paste the menu, one item on each line
            <textarea
              className={`${inputCls} mt-1 h-40 py-2 font-normal`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={kind === "restaurant" ? "Biryani:\nChicken biryani half 120 full 220\nVeg biryani 140\n\nTiffins:\nIdli (4 pcs) 40" : "Tomato 1 kg 40\nOnion 1 kg 35"}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btnPrimary} disabled={busy || !text.trim()} onClick={() => send({ text }, true)}>{busy ? "Reading…" : "Check the list"}</button>
            <label className={`${btnGhost} grid cursor-pointer place-items-center`}>
              Choose Excel or CSV file
              <input
                type="file"
                accept=".xlsx,.csv,.txt"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) await send({ file: await base64(file), name: file.name }, true);
                }}
              />
            </label>
            <button type="button" className={btnGhost} onClick={download}>Download the items as a sheet</button>
          </div>
          <p className="text-[13px] text-kart-muted">
            To change many prices, download the sheet, edit it in Excel and choose it here. Sizes are written as Half:120; Full:220 and add-ons as Raita:20; Egg:15.
            {kind === "medical" && " Items are saved as sold without a prescription unless the sheet has a Prescription column saying yes."}
          </p>
        </>
      )}
      {answer && (
        <>
          <p className="text-sm font-semibold">
            {source && "name" in source && `${source.name}: `}{answer.added} new, {answer.updated} to change, {answer.same} the same{answer.errors > 0 && <span className="text-red-700">, {answer.errors} with a mistake (these are skipped)</span>}
          </p>
          <ul className="max-h-96 divide-y divide-kart-line overflow-y-auto rounded-xl bg-white px-3">
            {[...answer.rows].sort((a, b) => Number(b.action === "error") - Number(a.action === "error")).map((r) => (
              <li key={r.row} className="flex items-start gap-3 py-2 text-sm">
                <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${STYLE[r.action]}`}>{LABEL[r.action]}</span>
                <span className="min-w-0 flex-1">
                  <b>{r.name || `Row ${r.row}`}</b> <span className="text-kart-muted">{[r.unit, r.section, r.veg === undefined ? "" : r.veg ? "🟢 Veg" : "🔴 Non-veg"].filter(Boolean).join(" · ")}</span>
                  {r.sizes && <span className="block text-kart-muted">Sizes: {r.sizes}</span>}
                  {r.addons && <span className="block text-kart-muted">Add-ons: {r.addons}</span>}
                  {r.error && <span className="block font-semibold text-red-700">Row {r.row}: {r.error}</span>}
                </span>
                {r.price !== undefined && <span className="shrink-0">{r.was !== undefined && <s className="mr-1 text-kart-muted">{rupee(r.was)}</s>}<b>{rupee(r.price)}</b></span>}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={busy || !todo} onClick={() => source && send(source, false)}>{busy ? "Saving…" : `Save ${todo} ${todo === 1 ? "item" : "items"}`}</button>
            <button type="button" className={btnGhost} onClick={() => setAnswer(null)}>Back</button>
          </div>
        </>
      )}
    </div>
  );
}
