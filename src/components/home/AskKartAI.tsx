import Link from "next/link";

const PROMPTS = ["Chicken biryani for 4", "Weekly groceries under ₹800", "Tea time snacks", "Reorder my last order"];

// Home entry point to the assistant.
export function AskKartAI() {
  return (
    <section className="mt-7 overflow-hidden rounded-3xl bg-gradient-to-br from-kart-green-deep to-kart-green p-5 text-white sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl">✨</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold">Ask Kart AI</h2>
          <p className="mt-0.5 text-sm opacity-90">Say what you&apos;re cooking or paste your list. Kart AI fills the cart for you.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <Link
                key={p}
                href={`/assistant?q=${encodeURIComponent(p)}`}
                className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-kart-green-deep hover:bg-kart-lime"
              >
                {p}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
