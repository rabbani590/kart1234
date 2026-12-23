"use client";

import { Choice, Section } from "@/components/checkout/Section";
import type { DeliverySlot } from "@/lib/store/checkout";
import { openWindows, orderSlotLabel, slotDate } from "@/lib/delivery-slot";
import { useNow } from "@/lib/store/orders";
import { useT } from "@/lib/i18n";

export const TIPS = [0, 10, 20, 30, 50];

export function slotLabel(s: DeliverySlot, t: (en: string, vars?: Record<string, string | number>) => string, eta: number) {
  return s.kind === "instant" ? t("In about {n} minutes", { n: eta }) : orderSlotLabel(s, Date.now(), t);
}

export function DeliverySection({
  slot,
  onSlot,
  tip,
  onTip,
  note,
  onNote,
  eta,
  nowOnly = false,
  after,
  pickup = false,
}: {
  slot: DeliverySlot;
  onSlot: (s: DeliverySlot) => void;
  tip: number;
  onTip: (t: number) => void;
  note: string;
  onNote: (n: string) => void;
  pickup?: boolean; // the customer collects it: a collection time, and no tip
  eta: number; // minutes to this address
  after?: string; // ordered with neighbours: delivered after this time
  nowOnly?: boolean; // a local shop's order: no slots to pick
}) {
  const t = useT();
  const now = useNow();
  const scheduled = slot.kind === "scheduled" ? slot : null;
  // Only times that haven't started; late in the evening that leaves tomorrow.
  const days = [slotDate(now), slotDate(now, 1)].filter((d) => openWindows(d, now).length);
  const pick = (date: string) => {
    const open = openWindows(date, now);
    onSlot({ kind: "scheduled", date, window: scheduled && open.includes(scheduled.window) ? scheduled.window : open[0] });
  };
  return (
    <Section step={2} title={pickup ? "Collection time" : "Delivery time"} done summary={after ? t("After {time}", { time: after }) : pickup && !scheduled ? t("As soon as it is ready") : slotLabel(slot, t, eta)}>
      <div role="radiogroup" aria-label={t(pickup ? "Collection time" : "Delivery time")} className="grid gap-2.5 sm:grid-cols-2">
        <Choice selected={slot.kind === "instant"} onSelect={() => onSlot({ kind: "instant" })}>
          <b className="block">⚡ {after ? t("After {time}", { time: after }) : t(pickup ? "As soon as it is ready" : "Instant delivery")}</b>
          <span className="text-[13px] text-kart-muted">{pickup ? t("We send you a message when you can come") : after ? t("Together with your neighbours' orders") : t("Arrives in about {n} minutes", { n: eta })}</span>
        </Choice>
        {!nowOnly && <Choice
          selected={!!scheduled}
          onSelect={() => !scheduled && pick(days[0])}
        >
          <b className="block">🗓 {t(pickup ? "Collect later" : "Schedule for later")}</b>
          <span className="text-[13px] text-kart-muted">{t("Pick a 2-hour slot today or tomorrow")}</span>
        </Choice>}
      </div>

      {scheduled && (
        <div className="mt-3 rounded-2xl bg-kart-offwhite p-3">
          <div className="mb-2 flex gap-2">
            {days.map((d) => (
              <Choice
                key={d}
                selected={scheduled.date === d}
                onSelect={() => pick(d)}
                className="px-4 py-1.5 text-sm font-bold"
              >
                {t(d === slotDate(now) ? "Today" : "Tomorrow")}
              </Choice>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {openWindows(scheduled.date, now).map((w) => (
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

      {!pickup && <div className="mt-4">
        <p className="text-sm font-bold">{t("Tip your delivery partner")}</p>
        <p className="mb-2 text-[13px] text-kart-muted">{t("100% of the tip goes to them.")}</p>
        <div className="flex flex-wrap gap-2">
          {TIPS.map((v) => (
            <Choice key={v} selected={tip === v} onSelect={() => onTip(v)} className="px-4 py-1.5 text-sm font-bold">
              {v ? `₹${v}` : t("No tip")}
            </Choice>
          ))}
        </div>
      </div>}

      <label className="mt-4 block text-sm font-bold">
        {t(pickup ? "Note for the store (optional)" : "Delivery instructions (optional)")}
        <input
          value={note}
          onChange={(e) => onNote(e.target.value.slice(0, 120))}
          placeholder={t(pickup ? "e.g. My brother will collect it" : "e.g. Don't ring the bell, leave at the gate")}
          className="mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line px-3.5 py-2.5 text-[15px] font-normal outline-none focus:border-kart-green"
        />
      </label>
    </Section>
  );
}
