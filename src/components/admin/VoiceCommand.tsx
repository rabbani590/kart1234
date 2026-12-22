"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { parseCommand, type VoiceAction } from "@/lib/admin/voice";
import { rupee } from "@/lib/format";
import { useAdminAuth } from "@/lib/store/admin-auth";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";
import { advanceOrder } from "./actions";
import { inputCls, useAdminCatalog, useAdminOrders } from "./ui";

// Minimal typing for the browser's speech recognition (Chrome, Edge, Android).
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;
const getRecognition = (): RecognitionCtor | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

type Done = { text: string; undo?: () => void };

const EXAMPLES = ["tomato stock 50", "add 20 onion", "milk price 30", "accept all orders", "టమాటా స్టాక్ 50", "పాలు ధర 30"];

// Speak (or type) a command to change stock and prices or handle orders.
export function VoiceCommand() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<"en-IN" | "te-IN">("en-IN");
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [action, setAction] = useState<VoiceAction | null>(null);
  const [done, setDone] = useState<Done[]>([]);
  const [error, setError] = useState("");
  const rec = useRef<Recognition | null>(null);
  const { products } = useAdminCatalog();
  const orders = useAdminOrders();
  const staff = useAdminAuth((s) => s.name) ?? "Admin";
  const router = useRouter();
  const [supported] = useState(() => !!getRecognition());

  useEffect(() => () => rec.current?.stop(), []);

  const understand = (text: string) => {
    setHeard(text);
    setError("");
    const a = parseCommand(text, products);
    if (a.kind === "go") {
      router.push(a.href);
      setDone((d) => [{ text: `Opened ${a.label}` }, ...d].slice(0, 5));
      setAction(null);
    } else setAction(a);
  };

  const listen = () => {
    const Ctor = getRecognition();
    if (!Ctor) return;
    if (listening) return rec.current?.stop();
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const text = last[0].transcript;
      setHeard(text);
      if (last.isFinal) understand(text);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Allow the microphone for this site to use voice." : "Didn't hear anything. Tap the mic and try again.");
    r.onend = () => setListening(false);
    rec.current = r;
    setAction(null);
    setHeard("");
    setListening(true);
    r.start();
  };

  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) understand(typed.trim());
    setTyped("");
  };

  const product = action && "productId" in action ? products.find((p) => p.id === action.productId) : undefined;

  const run = () => {
    if (!action) return;
    const cat = useCatalogAdmin.getState();
    if (action.kind === "accept-all") {
      const fresh = orders.filter((o) => o.status === "new");
      fresh.forEach((o) => advanceOrder(o.id, "accepted", staff));
      setDone((d) => [{ text: `Accepted ${fresh.length} new orders` }, ...d].slice(0, 5));
    } else if (action.kind === "accept") {
      const o = orders.find((x) => x.id.endsWith(action.orderId));
      if (!o) return setError(`No order #${action.orderId}.`);
      advanceOrder(o.id, "accepted", staff);
      setDone((d) => [{ text: `Accepted order #${o.id}` }, ...d].slice(0, 5));
    } else if (product && action.kind === "price") {
      if (action.value < 1) return setError("Price must be at least ₹1.");
      if (action.value > product.mrp) return setError(`₹${action.value} is above the MRP of ₹${product.mrp}. Change the MRP in Products first.`);
      const before = product.price;
      cat.setPrice(product.id, action.value);
      setDone((d) => [{ text: `${product.name} price ${rupee(before)} → ${rupee(action.value)}`, undo: () => cat.setPrice(product.id, before) }, ...d].slice(0, 5));
    } else if (product && (action.kind === "stock-set" || action.kind === "stock-add")) {
      const before = product.stock;
      const after = action.kind === "stock-add" ? before + action.value : action.value;
      cat.setStock(product.id, after);
      setDone((d) => [{ text: `${product.name} stock ${before} → ${after}`, undo: () => cat.setStock(product.id, before) }, ...d].slice(0, 5));
    }
    setAction(null);
    setHeard("");
  };

  const describe = (a: VoiceAction) => {
    if (a.kind === "accept-all") return `Accept all ${orders.filter((o) => o.status === "new").length} new orders`;
    if (a.kind === "accept") return `Accept order #${a.orderId}`;
    if (!product) return "";
    if (a.kind === "price") return `Set price to ${rupee(a.value)} (now ${rupee(product.price)})`;
    if (a.kind === "stock-add") return `Add ${a.value} to stock (now ${product.stock} → ${product.stock + a.value})`;
    if (a.kind === "stock-set") return `Set stock to ${a.value} (now ${product.stock})`;
    return "";
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Voice commands"
        title="Voice commands"
        className="fixed bottom-4 left-4 z-[94] md:right-4 md:left-auto grid size-14 place-items-center rounded-full bg-kart-green text-2xl text-white shadow-kart-lg hover:bg-kart-green-dark print:hidden"
      >
        🎤
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Voice commands"
          className="fixed bottom-20 left-4 z-[94] md:right-4 md:left-auto w-[min(380px,calc(100vw-2rem))] rounded-3xl border border-kart-line bg-white p-4 shadow-kart-lg print:hidden"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold">Voice commands</h2>
            <div role="group" aria-label="Language" className="flex overflow-hidden rounded-lg border border-kart-line text-xs font-bold">
              {(["en-IN", "te-IN"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`px-2.5 py-1 ${lang === l ? "bg-kart-green text-white" : ""}`}>
                  {l === "en-IN" ? "English" : "తెలుగు"}
                </button>
              ))}
            </div>
          </div>

          {supported ? (
            <button
              type="button"
              onClick={listen}
              className={`mx-auto mt-4 grid size-20 place-items-center rounded-full text-3xl text-white ${listening ? "animate-pulse bg-red-600" : "bg-kart-green hover:bg-kart-green-dark"}`}
              aria-label={listening ? "Stop listening" : "Start listening"}
            >
              {listening ? "■" : "🎤"}
            </button>
          ) : (
            <p className="mt-3 rounded-xl bg-kart-offwhite p-3 text-sm text-kart-muted">This browser can&apos;t listen. Use Chrome, or type the command below.</p>
          )}
          <p className="mt-2 min-h-5 text-center text-sm font-semibold">{listening && !heard ? "Listening…" : heard && `“${heard}”`}</p>

          <form onSubmit={submitTyped} className="mt-2 flex gap-2">
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="or type: tomato stock 50" aria-label="Type a command" className={`${inputCls} h-9`} />
            <button type="submit" className="h-9 rounded-lg bg-kart-mint px-3 text-sm font-bold text-kart-green-dark">
              Go
            </button>
          </form>

          {action && action.kind === "unknown" && <p className="mt-3 text-sm font-semibold text-red-700">{action.reason}</p>}
          {action && action.kind !== "unknown" && action.kind !== "go" && (
            <div className="mt-3 rounded-2xl border-2 border-kart-green p-3">
              {product && (
                <label className="mb-1 block text-xs font-bold text-kart-muted">
                  Product
                  <select
                    value={product.id}
                    onChange={(e) => setAction({ ...action, productId: Number(e.target.value) } as VoiceAction)}
                    className={`${inputCls} mt-1 h-9 font-semibold text-kart-ink`}
                  >
                    {"options" in action &&
                      action.options.map((id) => {
                        const p = products.find((x) => x.id === id);
                        return p ? <option key={id} value={id}>{`${p.icon} ${p.name} · ${p.unit}`}</option> : null;
                      })}
                  </select>
                </label>
              )}
              <p className="font-bold">{describe(action)}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={run} className="h-10 flex-1 rounded-lg bg-kart-green font-bold text-white hover:bg-kart-green-dark">
                  Do it
                </button>
                <button type="button" onClick={() => setAction(null)} className="h-10 rounded-lg px-3 font-bold hover:bg-kart-offwhite">
                  Cancel
                </button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          {done.length > 0 ? (
            <ul className="mt-3 space-y-1 border-t border-kart-line pt-2 text-sm">
              {done.map((d, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="text-kart-green">✓</span>
                  <span className="flex-1">{d.text}</span>
                  {d.undo && (
                    <button
                      type="button"
                      onClick={() => {
                        d.undo?.();
                        setDone((all) => all.filter((x) => x !== d));
                      }}
                      className="text-xs font-bold text-kart-muted hover:text-kart-ink"
                    >
                      Undo
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 border-t border-kart-line pt-2 text-xs text-kart-muted">Try: {EXAMPLES.map((e) => `“${e}”`).join(", ")}</p>
          )}
        </div>
      )}
    </>
  );
}
