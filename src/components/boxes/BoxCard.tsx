"use client";

import type { PublicBox } from "@/lib/boxes";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { say } from "@/lib/speech";
import { useBox } from "./useBox";

/** One ready box with pictures of what is inside. Tap the picture to hear it; one button puts all of it in the cart. */
export function BoxCard({ box }: { box: PublicBox }) {
  const t = useT();
  const unit = useUnit();
  const telugu = useLang((s) => s.lang === "te");
  const b = useBox(box.items);
  if (!b) return null;
  const name = (telugu && box.nameTe) || t(box.name);
  const inside = b.lines.map((l) => (l.qty > 1 ? `${l.qty} ${t(l.p.name)}` : t(l.p.name))).join(", ");
  const spoken = telugu ? `${name}. ${inside}. ${b.price} రూపాయలు` : `${name}. ${inside}. ${b.price} rupees`;
  return (
    <article className={`flex flex-col rounded-3xl border-2 bg-white p-3 ${b.inCart ? "border-kart-green" : "border-kart-line"}`}>
      <button
        type="button"
        onClick={() => say(spoken, telugu ? "te-IN" : "en-IN")}
        aria-label={`${name}. ${inside}. ${rupee(b.price)}. ${t("Tap to hear")}`}
        className="flex items-center gap-3 rounded-2xl bg-kart-offwhite p-3 text-left active:bg-kart-mint"
      >
        <span className="text-6xl leading-none" aria-hidden>{box.icon}</span>
        <span className="min-w-0 flex-1">
          <b className="block text-lg leading-tight">{name}</b>
          <span className="text-2xl font-extrabold">{rupee(b.price)}</span>
          {b.mrp > b.price && <s className="ml-2 text-sm text-kart-muted">{rupee(b.mrp)}</s>}
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white shadow-kart" aria-hidden>🔊</span>
      </button>
      <ul className="my-3 grid flex-1 content-start gap-1.5">
        {b.lines.map(({ p, qty }) => (
          <li key={p.id} className="flex items-center gap-2.5 text-[15px]">
            <span className="text-3xl leading-none" aria-hidden>{p.icon}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <b className="font-semibold">{t(p.name)}</b> <span className="text-sm text-kart-muted">{unit(p.unit)}</span>
            </span>
            {qty > 1 && <b>× {qty}</b>}
          </li>
        ))}
      </ul>
      {b.inCart > 0 && <p role="status" className="mb-2 text-center text-[15px] font-bold text-kart-green-dark">✓ {t("In your cart: {n}", { n: b.inCart })}</p>}
      <button
        type="button"
        onClick={b.add}
        disabled={!b.canAdd}
        aria-label={`${b.inCart ? t("Add one more") : t("Add this box")}: ${name}`}
        className="h-14 rounded-2xl bg-kart-green text-lg font-extrabold text-white hover:bg-kart-green-dark disabled:bg-kart-offwhite disabled:text-kart-muted"
      >
        {b.soldOut ? t("Sold out for now") : !b.canAdd ? t("No more left") : b.inCart ? `+ ${t("Add one more")}` : `+ ${t("Add this box")}`}
      </button>
    </article>
  );
}
