"use client";

import type { ComplaintMessage } from "@/lib/complaints";
import { dateTime } from "@/lib/format-date";
import { useT } from "@/lib/i18n";

/** The conversation, seen by the customer ("customer") or by the admin ("store"). */
export function Messages({ list, me, photoPath }: { list: ComplaintMessage[]; me: "customer" | "store"; photoPath: string }) {
  const t = useT();
  return (
    <ol className="grid gap-3">
      {list.map((m) => {
        const mine = m.from === me;
        return (
          <li key={m.id} className={`max-w-[88%] rounded-2xl px-4 py-3 ${mine ? "justify-self-end bg-kart-mint" : "justify-self-start border border-kart-line bg-white"}`}>
            <p className="text-xs font-bold text-kart-green-dark">{mine ? t("You") : me === "customer" ? "Pakkinti Basket" : "Customer"}</p>
            <p className="mt-0.5 text-[15px] break-words whitespace-pre-wrap">{m.text}</p>
            {m.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.photos.map((id, i) => (
                  <a key={id} href={`${photoPath}/${id}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${photoPath}/${id}`} alt={t("Photo {n}", { n: i + 1 })} className="size-24 rounded-xl border border-kart-line bg-white object-cover" />
                  </a>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-kart-muted">{dateTime(m.at)}</p>
          </li>
        );
      })}
    </ol>
  );
}
