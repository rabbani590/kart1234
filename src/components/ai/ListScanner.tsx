"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { picksTotal, readList, readListLine, type ListLine } from "@/lib/ai/assistant";
import { readListPhoto, type ScanLang, type ScanProgress } from "@/lib/ai/list-photo";
import { productById, variantsOf } from "@/lib/api";
import { useCart } from "@/lib/store/cart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";

type Row = ListLine & { key: number; qty: number; off?: boolean };
type Step = "pick" | "reading" | "review";

const LANGS: { id: string; label: string; langs: ScanLang[] }[] = [
  { id: "both", label: "English + Telugu", langs: ["eng", "tel"] },
  { id: "eng", label: "English", langs: ["eng"] },
  { id: "tel", label: "Telugu", langs: ["tel"] },
];

let nextKey = 1;
const toRows = (lines: ListLine[]): Row[] => lines.map((l) => ({ ...l, key: nextKey++, qty: l.pick?.qty ?? 1 }));

// Snap a photo of a handwritten (or printed) shopping list; Pakkinti AI reads it and fills the cart.
export function ListScanner() {
  const t = useT();
  const unit = useUnit();
  const router = useRouter();
  const lang = useLang((s) => s.lang);
  const addToCart = useCart((s) => s.add);
  const [step, setStep] = useState<Step>("pick");
  const [langId, setLangId] = useState("both");
  const [photo, setPhoto] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress>({ stage: "loading", pct: 0 });
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [extra, setExtra] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  const scan = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setAdded(false);
    setPhoto(URL.createObjectURL(file));
    setStep("reading");
    setProgress({ stage: "loading", pct: 0 });
    try {
      const langs = LANGS.find((l) => l.id === langId)!.langs;
      const text = await readListPhoto(file, langs, setProgress);
      const lines = readList(text);
      setRows(toRows(lines));
      if (!lines.length) setError(t("We couldn't read any words in this photo. Try again in brighter light, or type your list below."));
      setStep("review");
    } catch {
      setError(t("The list reader couldn't load. Check your internet connection and try again, or type your list below."));
      setRows([]);
      setStep("review");
    }
  };

  const fromText = (text: string) => {
    const lines = readList(text);
    if (!lines.length) return;
    setRows((r) => [...r, ...toRows(lines)]);
    setStep("review");
    setAdded(false);
  };

  const update = (key: number, change: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const refix = (key: number, text: string) => {
    const line = readListLine(text);
    update(key, { ...line, qty: line.pick?.qty ?? 1, guess: line.guess, pick: line.pick, off: false });
    setEditing(null);
  };

  const chosen = rows.filter((r) => r.pick && !r.off && r.qty > 0).map((r) => ({ id: r.pick!.id, qty: r.qty }));
  const missing = rows.filter((r) => !r.pick);
  const count = chosen.reduce((n, p) => n + p.qty, 0);

  const addAll = (go: boolean) => {
    for (const p of chosen) for (let i = 0; i < p.qty; i++) addToCart(p.id);
    setAdded(true);
    if (go) router.push("/checkout");
  };

  const reset = () => {
    setStep("pick");
    setRows([]);
    setPhoto(null);
    setError("");
    setAdded(false);
  };

  const fileInputs = (
    <>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => scan(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" onChange={(e) => scan(e.target.files?.[0])} />
    </>
  );

  return (
    <div className="mx-auto max-w-2xl pb-6">
      {fileInputs}
      <div className="mt-4 flex items-center gap-3">
        <Link href="/assistant" aria-label={t("Back to Pakkinti AI")} className="grid size-10 place-items-center rounded-xl bg-kart-offwhite text-lg">
          ‹
        </Link>
        <div>
          <h1 className="text-xl leading-tight font-extrabold">📝 {t("Shop from your list")}</h1>
          <p className="text-sm text-kart-muted">{t("Snap your handwritten list, Pakkinti AI adds the items")}</p>
        </div>
      </div>

      {step === "pick" && (
        <>
          <section className="mt-5 rounded-3xl bg-gradient-to-br from-kart-green-deep to-kart-green p-5 text-white">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/15 text-4xl">📸</span>
              <p className="text-[15px] leading-snug opacity-95">
                {t("Take a photo of your shopping list. We read it, match each line to a product and you check it before adding to cart.")}
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => camera.current?.click()} className="h-12 rounded-xl bg-white font-bold text-kart-green-deep">
                📷 {t("Take photo")}
              </button>
              <button type="button" onClick={() => gallery.current?.click()} className="h-12 rounded-xl border-[1.5px] border-white/70 font-bold">
                🖼️ {t("From gallery")}
              </button>
            </div>
          </section>

          <div className="mt-4">
            <p className="mb-2 text-sm font-bold">{t("My list is written in")}</p>
            <div className="flex flex-wrap gap-2">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={langId === l.id}
                  onClick={() => setLangId(l.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${langId === l.id ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"}`}
                >
                  {t(l.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-kart-line p-4 text-sm">
            <p className="font-bold">💡 {t("For the best reading")}</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-kart-muted">
              <li>{t("One item per line, with the amount: “Rice 5 kg”")}</li>
              <li>{t("Clear block letters in dark pen work best; joined-up writing is harder to read")}</li>
              <li>{t("Good light, paper flat, photo straight from above")}</li>
              <li>{t("First time only: the reader downloads about 5 MB")}</li>
            </ul>
          </div>

          <TypeBox
            value={typed}
            onChange={setTyped}
            onSubmit={() => {
              fromText(typed);
              setTyped("");
            }}
            label={t("No photo? Type or paste your list")}
            placeholder={lang === "te" ? "బియ్యం 5 కేజీ\nఉల్లిపాయలు 2 కేజీ\nపాలు 2" : "Rice 5 kg\nOnions 2 kg\nMilk 2"}
            button={t("Read my list")}
          />
        </>
      )}

      {step === "reading" && (
        <section className="mt-6 text-center" aria-live="polite">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={t("Your list")} className="mx-auto max-h-[45vh] rounded-2xl border border-kart-line object-contain" />
          )}
          <p className="mt-5 font-bold">
            {progress.stage === "loading" ? t("Getting the list reader ready…") : t("Reading your list… {n}%", { n: progress.pct })}
          </p>
          <div className="mx-auto mt-3 h-2.5 max-w-xs overflow-hidden rounded-full bg-kart-offwhite">
            <div
              className="h-full rounded-full bg-kart-green transition-[width] duration-300"
              style={{ width: `${progress.stage === "loading" ? Math.max(5, progress.pct * 0.3) : 30 + progress.pct * 0.7}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-kart-muted">{t("This takes 5 to 20 seconds on a phone.")}</p>
        </section>
      )}

      {step === "review" && (
        <section className="mt-5">
          <div className="flex items-start gap-3">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt={t("Your list")} className="size-20 shrink-0 rounded-xl border border-kart-line object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {rows.length
                  ? t("Found {n} of {total} lines. Check them before adding.", { n: rows.length - missing.length, total: rows.length })
                  : t("Nothing to add yet")}
              </p>
              <p className="mt-0.5 text-xs text-kart-muted">{t("Tap ✎ to fix a line we read wrong. Items marked “Check” are our best guess.")}</p>
              <button type="button" onClick={reset} className="mt-1.5 text-sm font-semibold text-kart-green">
                📷 {t("Scan another photo")}
              </button>
            </div>
          </div>

          {error && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">{error}</p>}

          {rows.length > 0 && (
            <ul className="mt-4 overflow-hidden rounded-2xl border border-kart-line">
              {rows.map((r) => {
                const p = r.pick ? productById(r.pick.id) : undefined;
                const variants = p ? variantsOf(p) : [];
                return (
                  <li key={r.key} className={`border-b border-kart-line px-3 py-2.5 last:border-b-0 ${r.off ? "opacity-50" : ""}`}>
                    <div className="flex items-center gap-1.5 text-xs text-kart-muted">
                      <span className="shrink-0">{t("We read:")}</span>
                      {editing === r.key ? (
                        <FixBox initial={r.read} onDone={(v) => refix(r.key, v)} onCancel={() => setEditing(null)} />
                      ) : (
                        <>
                          <span className="min-w-0 truncate font-semibold text-kart-ink">“{r.read}”</span>
                          <button
                            type="button"
                            onClick={() => setEditing(r.key)}
                            aria-label={t("Fix this line")}
                            className="ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-sm font-bold text-kart-green hover:bg-kart-mint"
                          >
                            ✎
                          </button>
                        </>
                      )}
                    </div>
                    {p ? (
                      <div className="mt-1.5 flex items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{p.icon}</span>
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="truncate font-semibold">
                            {t(p.name)}
                            {r.guess && !r.off && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">{t("Check")}</span>
                            )}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-kart-muted">
                            {variants.length > 1 ? (
                              <select
                                value={p.id}
                                aria-label={`${t("Pack size")}: ${t(p.name)}`}
                                onChange={(e) => update(r.key, { pick: { id: Number(e.target.value), qty: r.qty } })}
                                className="rounded-md border border-kart-line bg-white px-1 py-0.5 text-xs text-kart-ink"
                              >
                                {variants.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {unit(v.unit)} · {rupee(v.price)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span>
                                {unit(p.unit)} · {rupee(p.price)}
                              </span>
                            )}
                          </div>
                        </div>
                        {r.off ? (
                          <button type="button" onClick={() => update(r.key, { off: false })} className="text-sm font-bold text-kart-green">
                            {t("Undo")}
                          </button>
                        ) : (
                          <div className="flex items-center rounded-lg border border-kart-line text-sm font-bold">
                            <button
                              type="button"
                              aria-label={`${t("One less")}: ${t(p.name)}`}
                              onClick={() => (r.qty <= 1 ? update(r.key, { off: true }) : update(r.key, { qty: r.qty - 1 }))}
                              className="size-8"
                            >
                              −
                            </button>
                            <span className="min-w-5 text-center">{r.qty}</span>
                            <button type="button" aria-label={`${t("One more")}: ${t(p.name)}`} onClick={() => update(r.key, { qty: Math.min(50, r.qty + 1) })} className="size-8">
                              +
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      editing !== r.key && (
                        <div className="mt-1.5 flex items-center gap-2 text-sm">
                          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-xl">❓</span>
                          <span className="flex-1 text-kart-muted">{t("Couldn't match this")}</span>
                          <button type="button" onClick={() => setEditing(r.key)} className="rounded-lg border border-kart-green px-2.5 py-1 text-xs font-bold text-kart-green">
                            {t("Fix")}
                          </button>
                          <button type="button" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} className="rounded-lg px-2 py-1 text-xs font-semibold text-kart-muted">
                            {t("Remove")}
                          </button>
                        </div>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <TypeBox
            value={extra}
            onChange={setExtra}
            onSubmit={() => {
              fromText(extra);
              setExtra("");
            }}
            label={t("Missed something? Add it here")}
            placeholder={lang === "te" ? "చక్కెర 1 కేజీ" : "Sugar 1 kg"}
            button={t("Add line")}
            single
          />

          {chosen.length > 0 && (
            <div className={`${added ? "" : "sticky bottom-[72px] md:bottom-0"} z-10 -mx-4 mt-4 flex flex-wrap items-center gap-2 border-t border-kart-line bg-white px-4 py-3`}>
              <span className="mr-auto text-sm">
                <b>{t("{n} items", { n: count })}</b> · {rupee(picksTotal(chosen))}
              </span>
              {added ? (
                <>
                  <span className="text-sm font-bold text-kart-green">✓ {t("Added to cart")}</span>
                  <Link href="/cart" className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white">
                    {t("View cart")} ›
                  </Link>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => addAll(false)} className="rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-2.5 text-sm font-bold text-kart-green">
                    {t("Add all to cart")}
                  </button>
                  <button type="button" onClick={() => addAll(true)} className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark">
                    {t("Order now")} ›
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function FixBox({ initial, onDone, onCancel }: { initial: string; onDone: (v: string) => void; onCancel: () => void }) {
  const t = useT();
  const [v, setV] = useState(initial);
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onDone(v);
      }}
    >
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        aria-label={t("Fix this line")}
        className="h-9 min-w-0 flex-1 rounded-lg border border-kart-green bg-white px-2 text-sm text-kart-ink outline-none"
      />
      <button type="submit" className="h-9 shrink-0 rounded-lg bg-kart-green px-3 text-xs font-bold text-white">
        {t("OK")}
      </button>
      <button type="button" onClick={onCancel} aria-label={t("Cancel")} className="h-9 shrink-0 px-1 text-sm text-kart-muted">
        ✕
      </button>
    </form>
  );
}

function TypeBox({
  value,
  onChange,
  onSubmit,
  label,
  placeholder,
  button,
  single,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  label: string;
  placeholder: string;
  button: string;
  single?: boolean;
}) {
  return (
    <form
      className="mt-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit();
      }}
    >
      <label className="mb-2 block text-sm font-bold">
        {label}
        {single ? (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="mt-2 h-11 w-full rounded-xl border border-kart-line bg-kart-offwhite px-3 text-base font-normal outline-none focus:border-kart-green focus:bg-white"
          />
        ) : (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={4}
            className="mt-2 w-full rounded-xl border border-kart-line bg-kart-offwhite px-3 py-2.5 text-base font-normal outline-none focus:border-kart-green focus:bg-white"
          />
        )}
      </label>
      <button type="submit" disabled={!value.trim()} className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">
        {button}
      </button>
    </form>
  );
}
