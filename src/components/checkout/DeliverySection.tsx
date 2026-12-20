"use client";

import { Choice, Section } from "@/components/checkout/Section";
import type { DeliverySlot } from "@/lib/store/checkout";
import { useT } from "@/lib/i18n";

const WINDOWS = ["7 – 9 AM", "9 – 11 AM", "12 – 2 PM", "5 – 7 PM", "7 – 9 PM"];
const DAYS = ["Today", "Tomorrow"];
export const TIPS = [0, 10, 20, 30, 50];

export function slotLabel(s: DeliverySlot, t: (en: string) => string = (x) => x) {
  return s.kind === "instant" ? t("Instant · in 10 minutes") : `${t(s.day)}, ${s.window}`;
}

export function DeliverySection({
  slot,
  onSlot,
  tip,
  onTip,
  note,
  onNote,
}: {
  slot: DeliverySlot;
  onSlot: (s: DeliverySlot) => void;
  tip: number;
  onTip: (t: number) => void;
  note: string;
  onNote: (n: string) => void;
}) {
  const t = useT();
  const scheduled = slot.kind === "scheduled" ? slot : null;
  return (
    <Section step={2} title="Delivery time" done summary={slotLabel(slot, t)}>
      <div role="radiogroup" aria-label={t("Delivery time")} className="grid gap-2.5 sm:grid-cols-2">
        <Choice selected={slot.kind === "instant"} onSelect={() => onSlot({ kind: "instant" })}>
          <b className="block">⚡ {t("Instant delivery")}</b>
          <span className="text-[13px] text-kart-muted">{t("Arrives in about 10 minutes")}</span>
        </Choice>
        <Choice
          selected={!!scheduled}
          onSelect={() => onSlot(scheduled ?? { kind: "scheduled", day: DAYS[0], window: WINDOWS[3] })}
        >
          <b className="block">🗓 {t("Schedule for later")}</b>
          <span className="text-[13px] text-kart-muted">{t("Pick a 2-hour slot today or tomorrow")}</span>
        </Choice>
      </div>

      {scheduled && (
        <div className="mt-3 rounded-2xl bg-kart-offwhite p-3">
          <div className="mb-2 flex gap-2">
            {DAYS.map((d) => (
              <Choice
                key={d}
                selected={scheduled.day === d}
                onSelect={() => onSlot({ ...scheduled, day: d })}
                className="px-4 py-1.5 text-sm font-bold"
              >
                {t(d)}
              </Choice>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {WINDOWS.map((w) => (
              <Choice
                key={w}
                selected={scheduled.window === w}
                onSelect={() => onSlot({ ...scheduled, window: w })}
                className="px-3 py-1.5 text-sm"
              >
                {w}
              </Choice>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <p className="text-sm font-bold">{t("Tip your delivery partner")}</p>
        <p className="mb-2 text-[13px] text-kart-muted">{t("100% of the tip goes to them.")}</p>
        <div className="flex flex-wrap gap-2">
          {TIPS.map((v) => (
            <Choice key={v} selected={tip === v} onSelect={() => onTip(v)} className="px-4 py-1.5 text-sm font-bold">
              {v ? `₹${v}` : t("No tip")}
            </Choice>
          ))}
        </div>
      </div>

      <label className="mt-4 block text-sm font-bold">
        {t("Delivery instructions (optional)")}
        <input
          value={note}
          onChange={(e) => onNote(e.target.value.slice(0, 120))}
          placeholder={t("e.g. Don't ring the bell, leave at the gate")}
          className="mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line px-3.5 py-2.5 text-[15px] font-normal outline-none focus:border-kart-green"
        />
      </label>
    </Section>
  );
}
