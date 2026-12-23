"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n";
import { useRunningLow } from "@/lib/running-low-client";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { LowItems } from "./LowItems";

const DAY = 86_400_000;

function Switch({ on, title, text, onChange }: { on: boolean; title: string; text: string; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 p-4">
      <span className="flex-1"><b className="block">{title}</b><span className="text-sm text-kart-muted">{text}</span></span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-6 shrink-0 accent-kart-green" />
    </label>
  );
}

// /running-low: what is about to finish, what comes next, and the switches.
export function RunningLowView() {
  const t = useT();
  const now = useNow();
  const { phone, data, error, change } = useRunningLow();
  const [failed, setFailed] = useState(false);
  const note = "rounded-2xl bg-kart-offwhite px-4 py-8 text-center text-kart-muted";
  const save = async (body: object) => {
    const ok = await change(body);
    setFailed(!ok);
    return ok;
  };

  if (!phone)
    return (
      <div className={note}>
        <p>{t("Log in, and we tell you when something you buy regularly may finish.")}</p>
        <button type="button" onClick={() => useUser.getState().setLoginOpen(true)} className="mt-3 rounded-xl bg-kart-green px-5 py-2.5 font-bold text-white hover:bg-kart-green-dark">{t("Login")}</button>
      </div>
    );
  if (!data) return error ? <p role="alert" className={note}>{t(error)}</p> : <div className="h-60 rounded-2xl bg-kart-offwhite" aria-hidden />;

  return (
    <div className="grid gap-5 pb-24">
      {failed && <p role="alert" className="rounded-2xl bg-red-50 p-3 font-semibold text-red-700">{t(error || "Something went wrong. Please try again.")}</p>}
      {data.on && data.items.length > 0 && (
        <section className="rounded-3xl border-2 border-orange-200 bg-orange-50 p-4">
          <h2 className="mb-3 text-lg font-extrabold">{t("May finish soon")}</h2>
          <LowItems key={data.items.map((i) => i.key).join()} items={data.items} change={save} />
        </section>
      )}
      {data.on && !data.items.length && (
        <p className={note}>
          {t(data.learning ? "We are still learning what you buy. After you buy something on three different days, we can tell you when it may finish." : "Nothing is running low now.")}
        </p>
      )}
      {data.on && data.items.length + data.next.length > 0 && (
        <section className="rounded-3xl border border-kart-line bg-white p-4">
          <h2 className="text-lg font-extrabold">{t("Things you buy regularly")}</h2>
          <ul>
            {[...data.items, ...data.next].map((i) => {
              const days = now ? Math.round((i.dueAt - now) / DAY) : 0;
              return (
                <li key={i.key} className="flex items-center gap-3 border-b border-kart-line py-3 last:border-0">
                  <span className="text-2xl" aria-hidden>{i.icon ?? "🛒"}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block leading-snug">{t(i.name)}</b>
                    <span className="text-sm text-kart-muted">{days === 1 ? t("May finish by tomorrow") : days > 0 ? t("May finish in about {n} days", { n: days }) : t("May be finished by now")}</span>
                  </span>
                  <button type="button" onClick={() => void save({ never: i.key })} className="shrink-0 rounded-xl border border-kart-line px-3 py-2.5 text-sm font-semibold">{t("Don't ask about this")}</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {data.never.length > 0 && (
        <section className="rounded-3xl border border-kart-line bg-white p-4">
          <h2 className="text-lg font-extrabold">{t("We don't ask about these")}</h2>
          <ul>
            {data.never.map((i) => (
              <li key={i.key} className="flex items-center gap-3 border-b border-kart-line py-3 last:border-0">
                <b className="flex-1">{t(i.name)}</b>
                <button type="button" onClick={() => void save({ again: i.key })} className="rounded-xl border border-kart-line px-3 py-2.5 text-sm font-semibold">{t("Ask again")}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="divide-y divide-kart-line rounded-3xl border border-kart-line bg-white">
        <Switch on={data.on} title={t("Running low reminders")} text={t("Shown on the home page. Only you see them.")} onChange={(on) => void save({ on })} />
        {data.on && <Switch on={data.alerts} title={t("Send me a message too")} text={t("In your notifications and on your phone, at most once in three days.")} onChange={(alerts) => void save({ alerts })} />}
      </section>
    </div>
  );
}
