import Link from "next/link";
import { T } from "@/components/i18n/T";

const PROMPTS = ["Chicken biryani for 4", "Gongura chicken for 6", "Cool drinks for 10", "Weekly groceries under ₹800", "Reorder my last order"];

// Home entry point to the assistant.
export function AskKartAI() {
  return (
    <section className="mt-7 overflow-hidden rounded-3xl bg-gradient-to-br from-kart-green-deep to-kart-green p-5 text-white sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl">✨</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold"><T>Ask Pakkinti AI</T></h2>
          <p className="mt-0.5 text-sm opacity-90"><T>{"Say what you're cooking or paste your list. Pakkinti AI fills the cart for you."}</T></p>
          <Link
            href="/scan-list"
            className="mt-3 flex items-center gap-3 rounded-2xl bg-white/15 px-3 py-2.5 ring-1 ring-white/30 hover:bg-white/20"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-kart-lime text-xl text-kart-green-deep">📷</span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className="block"><T>Snap your shopping list</T></b>
              <span className="text-xs opacity-90"><T>Photo of a handwritten list, in English or Telugu</T></span>
            </span>
            <span aria-hidden className="text-lg">›</span>
          </Link>
          <div className="mt-3 flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <Link
                key={p}
                href={`/assistant?q=${encodeURIComponent(p)}`}
                className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-kart-green-deep hover:bg-kart-lime"
              >
                <T>{p}</T>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
