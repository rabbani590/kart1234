"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { picksTotal, readSpoken, type ListLine } from "@/lib/ai/assistant";
import { productById, variantsOf } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { getRecognition, say, type Recognition } from "@/lib/speech";
import { useAddKit } from "@/components/recipes/useAddKit";

type Row = ListLine & { key: number; qty: number };
type SpeechLang = "te-IN" | "en-IN";

let nextKey = 1;

const EXAMPLES: Record<SpeechLang, string[]> = {
  "te-IN": ["ఒక కిలో టమాటా", "రెండు లీటర్ల పాలు", "అర కిలో పచ్చిమిర్చి", "ఒక డజను గుడ్లు", "కందిపప్పు ఒక కిలో"],
  "en-IN": ["1 kg tomato", "2 litre milk", "half kg onion", "12 eggs", "1 kg toor dal"],
};

// Order by speaking, for elders and anyone who doesn't like typing.
// Each sentence is turned into items the shopper checks before adding.
export function VoiceOrder() {
  const t = useT();
  const unit = useUnit();
  const router = useRouter();
  const siteLang = useLang((s) => s.lang);
  const addKit = useAddKit();
  const [lang, setLang] = useState<SpeechLang>(siteLang === "te" ? "te-IN" : "en-IN");
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState<number | null>(null);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    // Feature check after mount so the server HTML and first paint match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(!!getRecognition());
    return () => rec.current?.stop();
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setLang(siteLang === "te" ? "te-IN" : "en-IN"), [siteLang]);

  const understand = (text: string) => {
    const lines = readSpoken(text);
    if (!lines.length) {
      setError(t("Sorry, I didn't catch an item. Try again, slowly, one or two items at a time."));
      return;
    }
    setError("");
    setAdded(null);
    setRows((r) => [...r, ...lines.map((l) => ({ ...l, key: nextKey++, qty: l.pick?.qty ?? 1 }))]);
    const found = lines.filter((l) => l.pick).length;
    if (found) say(lang === "te-IN" ? `${found} వస్తువులు లిస్ట్‌లో చేర్చాను` : `Got ${found} item${found > 1 ? "s" : ""}`, lang);
  };

  const listen = () => {
    const Ctor = getRecognition();
    if (!Ctor) return setSupported(false);
    if (listening) return rec.current?.stop();
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const text = last[0].transcript;
      setHeard(text);
      if (last.isFinal) understand(text);
    };
    r.onerror = (e) =>
      setError(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? t("Allow the microphone for this site to order by voice.")
          : e.error === "no-speech"
            ? t("I didn't hear anything. Tap the mic and speak.")
            : t("Voice isn't working right now. Please type your order below."),
      );
    r.onend = () => setListening(false);
    rec.current = r;
    setError("");
    setHeard("");
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    setHeard(typed.trim());
    understand(typed.trim());
    setTyped("");
  };

  const update = (key: number, change: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const drop = (key: number) => setRows((r) => r.filter((x) => x.key !== key));
  const chosen = rows.filter((r) => r.pick && r.qty > 0).map((r) => ({ id: r.pick!.id, qty: r.qty }));
  const count = chosen.reduce((n, p) => n + p.qty, 0);

  const addAll = (go: boolean) => {
    const { added: n } = addKit(chosen);
    setAdded(n);
    setRows([]);
    setHeard("");
    say(lang === "te-IN" ? "కార్ట్‌లో చేర్చాను" : "Added to your cart", lang);
    if (go) router.push("/cart");
  };

  return (
    <div className="mx-auto mt-5 max-w-2xl pb-28">
      <section className="rounded-3xl bg-gradient-to-br from-kart-green-deep to-kart-green p-5 text-center text-white sm:p-7">
        <h1 className="text-2xl font-extrabold sm:text-3xl">🎙️ {t("Order by voice")}</h1>
        <p className="mx-auto mt-1 max-w-md text-[15px] opacity-90">
          {t("Tap the mic and say what you need, like “ఒక కిలో టమాటా”. No typing needed.")}
        </p>

        <div role="radiogroup" aria-label={t("Language you will speak")} className="mx-auto mt-4 flex w-fit rounded-full bg-white/15 p-1">
          {(["te-IN", "en-IN"] as SpeechLang[]).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={`rounded-full px-5 py-2 text-base font-bold ${lang === l ? "bg-white text-kart-green-deep" : "text-white"}`}
            >
              {l === "te-IN" ? "తెలుగు" : "English"}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={listen}
          disabled={!supported}
          aria-pressed={listening}
          aria-label={listening ? t("Stop listening") : t("Tap to speak")}
          className={`relative mx-auto mt-6 grid size-32 place-items-center rounded-full text-6xl shadow-xl transition-transform active:scale-95 disabled:opacity-50 ${
            listening ? "bg-red-500" : "bg-kart-lime text-kart-green-deep"
          }`}
        >
          {listening && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60" aria-hidden />}
          <span className="relative">{listening ? "⏹" : "🎙️"}</span>
        </button>
        <p className="mt-3 min-h-7 text-lg font-bold" aria-live="polite">
          {listening ? (heard ? `“${heard}”` : t("Listening… speak now")) : heard ? `“${heard}”` : t("Tap to speak")}
        </p>
        {!supported && (
          <p className="mx-auto mt-2 max-w-md rounded-xl bg-white/15 px-3 py-2 text-sm">
            {t("This browser can't listen. Open Pakkinti Basket in Chrome to speak, or type your order below.")}
          </p>
        )}
      </section>

      {error && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-[15px] text-amber-900" role="alert">{error}</p>}

      <form onSubmit={submitTyped} className="mt-4 flex gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={t("Or type it: 1 kg tomato, 2 litre milk")}
          aria-label={t("Type your order")}
          className="h-12 min-w-0 flex-1 rounded-xl border border-kart-line bg-white px-3.5 text-base outline-none focus:border-kart-green"
        />
        <button type="submit" className="rounded-xl bg-kart-ink px-4 font-bold text-white">{t("Add")}</button>
      </form>

      {!rows.length && (
        <div className="mt-5">
          <p className="text-sm font-semibold text-kart-muted">{t("Try saying")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES[lang].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setHeard(ex);
                  understand(ex);
                }}
                className="rounded-full border border-kart-line bg-white px-3.5 py-2 text-[15px] font-semibold hover:border-kart-green"
              >
                “{ex}”
              </button>
            ))}
          </div>
          {added !== null && (
            <p className="mt-5 rounded-2xl bg-kart-mint p-4 text-center font-bold text-kart-green-deep">
              ✅ {t("Added to cart")} ·{" "}
              <Link href="/cart" className="underline">{t("View cart")}</Link>
            </p>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">{t("Your list")}</h2>
            <button type="button" onClick={() => setRows([])} className="text-sm font-semibold text-kart-muted">{t("Clear")}</button>
          </div>
          <p className="text-sm text-kart-muted">{t("Speak again to add more items. Check the amounts, then add them to your cart.")}</p>
          <ul className="mt-3 overflow-hidden rounded-2xl border border-kart-line bg-white">
            {rows.map((r) => {
              const p = r.pick ? productById(r.pick.id) : undefined;
              const variants = p ? variantsOf(p) : [];
              return (
                <li key={r.key} className="flex items-center gap-3 border-b border-kart-line px-3 py-3 last:border-b-0">
                  {p ? (
                    <>
                      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-3xl">{p.icon}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold">
                          {t(p.name)}
                          {r.guess && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800">{t("Check")}</span>}
                        </p>
                        {variants.length > 1 ? (
                          <select
                            value={p.id}
                            aria-label={`${t("Pack size")}: ${t(p.name)}`}
                            onChange={(e) => update(r.key, { pick: { id: Number(e.target.value), qty: r.qty } })}
                            className="mt-0.5 rounded-md border border-kart-line bg-white px-1 py-0.5 text-sm"
                          >
                            {variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {unit(v.unit)} · {rupee(v.price)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-sm text-kart-muted">{unit(p.unit)} · {rupee(p.price)}</p>
                        )}
                        <p className="truncate text-xs text-kart-muted">{t("We heard:")} “{r.read}”</p>
                      </div>
                      <div className="flex shrink-0 items-center rounded-xl border-[1.5px] border-kart-green text-lg font-bold text-kart-green-deep">
                        <button type="button" aria-label={`${t("One less")}: ${t(p.name)}`} onClick={() => (r.qty <= 1 ? drop(r.key) : update(r.key, { qty: r.qty - 1 }))} className="size-10">
                          −
                        </button>
                        <span className="min-w-6 text-center">{r.qty}</span>
                        <button type="button" aria-label={`${t("One more")}: ${t(p.name)}`} onClick={() => update(r.key, { qty: Math.min(50, r.qty + 1) })} className="size-10">
                          +
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-amber-50 text-2xl">❓</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">“{r.read}”</p>
                        <p className="text-sm text-kart-muted">{t("Couldn't match this")} · <Link href={`/search?q=${encodeURIComponent(r.read)}`} className="font-semibold text-kart-green">{t("Search")}</Link></p>
                      </div>
                      <button type="button" onClick={() => drop(r.key)} aria-label={t("Remove")} className="grid size-10 place-items-center rounded-lg text-kart-muted hover:bg-kart-offwhite">✕</button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {count > 0 && (
            <div className="sticky bottom-20 z-10 mt-4 flex gap-2 md:bottom-4">
              <button type="button" onClick={() => addAll(false)} className="flex-1 rounded-2xl border-2 border-kart-green bg-white py-3.5 text-base font-bold text-kart-green-deep">
                {t("Add to cart")}
              </button>
              <button type="button" onClick={() => addAll(true)} className="flex-[1.4] rounded-2xl bg-kart-green py-3.5 text-base font-bold text-white shadow-kart">
                {t("Add {n} items · {amount}", { n: count, amount: rupee(picksTotal(chosen)) })} ›
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
