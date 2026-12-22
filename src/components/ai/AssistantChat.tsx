"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ask, picksTotal, welcome, type Pick, type Reply } from "@/lib/ai/assistant";
import { productById } from "@/lib/api";
import { computeTotals, useCart } from "@/lib/store/cart";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";

type Msg = { id: number; from: "you" | "ai"; text: string; reply?: Reply; added?: boolean };
const KEY = "kart-ai-chat";

// Browser speech-to-text, where the browser offers it (Chrome, Edge, Safari).
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
  stop: () => void;
};
function getRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

export function AssistantChat() {
  const router = useRouter();
  const t = useT();
  const lang = useLang((s) => s.lang);
  const cart = useCart((s) => s.items);
  const addToCart = useCart((s) => s.add);
  const clearCart = useCart((s) => s.clear);
  const ordersReady = useOrdersHydrated();
  const orders = useOrders((s) => s.orders);
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: 0, from: "ai", text: welcome().text, reply: welcome() }]);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40)));
    } catch {}
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  // shown: what the bubble says (a tapped suggestion is sent in English but shown translated)
  const send = (value: string, base?: Msg[], shown?: string) => {
    const q = value.trim();
    if (!q) return;
    const pastOrders = (ordersReady ? orders : [])
      .filter((o) => !o.cancelledAt)
      .map((o) => o.lines.map((l) => ({ productId: l.productId, qty: l.qty })));
    const about = (base ?? msgs).findLast((m) => m.reply?.about)?.reply?.about;
    const reply = ask(q, { cart: useCart.getState().items, pastOrders, about }, useLang.getState().lang);
    setMsgs((m) => {
      const list = base ?? m;
      const id = (list.at(-1)?.id ?? 0) + 1;
      return [...list, { id, from: "you", text: shown ?? q }, { id: id + 1, from: "ai", text: reply.text, reply }];
    });
    setText("");
    if (reply.run === "clear-cart") clearCart();
    if (reply.run === "checkout") setTimeout(() => router.push("/checkout"), 900);
  };

  // Restore this tab's conversation, and run a prompt passed in the link (?q=…).
  // Waits for saved orders so "Reorder my last order" from a link sees them.
  useEffect(() => {
    if (started.current || !ordersReady) return;
    started.current = true;
    let saved: Msg[] = [];
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    } catch {}
    setCanSpeak(Boolean(getRecognition()));
    const q = new URLSearchParams(window.location.search).get("q");
    if (saved.length) setMsgs(saved);
    if (q) send(q, saved.length ? saved : undefined, t(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordersReady]);

  const addAll = (msgId: number, picks: Pick[], thenCheckout = false) => {
    for (const p of picks) for (let i = 0; i < p.qty; i++) addToCart(p.id);
    setMsgs((m) => m.map((x) => (x.id === msgId ? { ...x, added: true } : x)));
    if (thenCheckout) router.push("/checkout");
  };

  const toggleMic = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = getRecognition();
    if (!r) return;
    rec.current = r;
    r.lang = lang === "te" ? "te-IN" : "en-IN";
    r.interimResults = false;
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0].transcript).join(" ");
      setText(said);
      send(said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  };

  const cartTotals = computeTotals(cart);

  return (
    <div className="mx-auto flex max-w-2xl flex-col">
      <div className="sticky top-[125px] z-10 -mx-4 flex items-center gap-3 border-b border-kart-line bg-white/95 px-4 py-3 backdrop-blur md:top-[133px] lg:top-[76px]">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-kart-green to-kart-green-deep text-xl text-white">✨</span>
        <div className="flex-1">
          <h1 className="text-lg leading-tight font-extrabold">Pakkinti AI</h1>
          <p className="text-xs text-kart-muted">{t("Your shopping assistant")}</p>
        </div>
        <Link href="/scan-list" className="hidden rounded-xl border border-kart-green/40 px-3 py-2 text-sm font-bold text-kart-green-dark sm:block">
          📷 {t("Snap your list")}
        </Link>
        {cartTotals.count > 0 && (
          <Link href="/checkout" className="rounded-xl bg-kart-green px-3 py-2 text-sm font-bold text-white">
            {t("Checkout")} · {rupee(cartTotals.grand)}
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 py-4" aria-live="polite">
        {msgs.map((m) =>
          m.from === "you" ? (
            <p key={m.id} className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-kart-green px-4 py-2.5 text-white">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className="max-w-[95%] self-start">
              <p className="rounded-2xl rounded-bl-md bg-kart-offwhite px-4 py-2.5">
                {/* the greeting follows the language switch; other replies keep the language they were written in */}
                {m.id === 0 ? welcome(lang).text : m.text}
              </p>
              {m.reply?.picks && m.reply.picks.length > 0 && (
                <PicksCard
                  picks={m.reply.picks}
                  skipped={m.reply.skipped}
                  added={m.added}
                  showActions={m.reply.actions?.includes("add-all") ?? false}
                  onAdd={(p, go) => addAll(m.id, p, go)}
                />
              )}
              {m.reply?.actions?.includes("checkout") && !m.reply.actions.includes("add-all") && (
                <Link href="/checkout" className="mt-2 inline-block rounded-xl bg-kart-green px-4 py-2.5 font-bold text-white">
                  {t("Go to checkout")} ›
                </Link>
              )}
              {m.reply?.chips && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.reply.chips.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => send(c, undefined, t(c))}
                      className="rounded-full border border-kart-green/40 bg-white px-3 py-1.5 text-sm font-semibold text-kart-green-dark hover:bg-kart-mint"
                    >
                      {t(c)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="sticky bottom-[72px] -mx-4 flex items-center gap-1.5 sm:gap-2 border-t border-kart-line bg-white px-4 py-3 md:bottom-0"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t(listening ? "Listening…" : "Try “chicken biryani for 4”")}
          aria-label={t("Message Pakkinti AI")}
          className="h-12 min-w-0 flex-1 rounded-xl border border-kart-line bg-kart-offwhite px-3 text-base outline-none placeholder:text-sm sm:px-4 sm:placeholder:text-base focus:border-kart-green focus:bg-white"
        />
        <Link
          href="/scan-list"
          aria-label={t("Snap your shopping list")}
          title={t("Snap your shopping list")}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-kart-mint text-xl text-kart-green-dark"
        >
          📷
        </Link>
        {canSpeak && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={t(listening ? "Stop listening" : "Speak")}
            aria-pressed={listening}
            className={`grid size-12 shrink-0 place-items-center rounded-xl text-xl ${listening ? "animate-pulse bg-red-500 text-white" : "bg-kart-mint text-kart-green-dark"}`}
          >
            🎤
          </button>
        )}
        <button type="submit" className="h-12 shrink-0 rounded-xl bg-kart-green px-3.5 font-bold text-white hover:bg-kart-green-dark sm:px-4" aria-label={t("Send")}>
          <span className="sm:hidden" aria-hidden>➤</span>
          <span className="hidden sm:inline">{t("Send")}</span>
        </button>
      </form>
      <button
        type="button"
        onClick={() => setMsgs([{ id: 0, from: "ai", text: welcome().text, reply: welcome() }])}
        className="mt-1 mb-2 self-center text-xs font-semibold text-kart-muted hover:text-kart-green"
      >
        {t("Start a new chat")}
      </button>
    </div>
  );
}

function PicksCard({
  picks,
  skipped,
  added,
  showActions,
  onAdd,
}: {
  picks: Pick[];
  skipped?: string[];
  added?: boolean;
  showActions: boolean;
  onAdd: (picks: Pick[], thenCheckout: boolean) => void;
}) {
  const [list, setList] = useState(picks);
  const t = useT();
  const unit = useUnit();
  const total = picksTotal(list);
  const set = (id: number, d: number) =>
    setList((l) => l.map((p) => (p.id === id ? { ...p, qty: Math.max(0, p.qty + d) } : p)).filter((p) => p.qty > 0));

  return (
    <div className="mt-2 overflow-hidden rounded-2xl border border-kart-line bg-white">
      <ul>
        {list.map((pk) => {
          const p = productById(pk.id);
          if (!p) return null;
          return (
            <li key={pk.id} className="flex items-center gap-3 border-b border-kart-line px-3 py-2">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{p.icon}</span>
              <div className="min-w-0 flex-1 text-sm">
                <Link href={`/p/${p.slug}`} className="block truncate font-semibold hover:text-kart-green">
                  {t(p.name)}
                </Link>
                <span className="text-xs text-kart-muted">
                  {unit(p.unit)} · {rupee(p.price)}
                  {pk.note && <span className="ml-1 rounded bg-kart-mint px-1 font-semibold text-kart-green-dark">{t(pk.note)}</span>}
                </span>
              </div>
              {!added ? (
                <div className="flex items-center rounded-lg border border-kart-line text-sm font-bold">
                  <button type="button" aria-label={`${t("One less")}: ${t(p.name)}`} onClick={() => set(pk.id, -1)} className="size-8">
                    −
                  </button>
                  <span className="min-w-5 text-center">{pk.qty}</span>
                  <button type="button" aria-label={`${t("One more")}: ${t(p.name)}`} onClick={() => set(pk.id, 1)} className="size-8">
                    +
                  </button>
                </div>
              ) : (
                <span className="text-sm font-bold">× {pk.qty}</span>
              )}
            </li>
          );
        })}
      </ul>
      {skipped && skipped.length > 0 && (
        <p className="border-b border-kart-line px-3 py-2 text-xs text-kart-muted">
          {t("Not added:")} {skipped.join(", ")}
        </p>
      )}
      {showActions && (
        <div className="flex flex-wrap items-center gap-2 bg-kart-offwhite p-3">
          <span className="mr-auto text-sm">
            <b>{t("{n} items", { n: list.reduce((n, p) => n + p.qty, 0) })}</b> · {rupee(total)}
          </span>
          {added ? (
            <>
              <span className="text-sm font-bold text-kart-green">✓ {t("Added to cart")}</span>
              <Link href="/checkout" className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white">
                {t("Place order")} ›
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!list.length}
                onClick={() => onAdd(list, false)}
                className="rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-2.5 text-sm font-bold text-kart-green disabled:opacity-50"
              >
                {t("Add all to cart")}
              </button>
              <button
                type="button"
                disabled={!list.length}
                onClick={() => onAdd(list, true)}
                className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark disabled:opacity-50"
              >
                {t("Order now")} ›
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
