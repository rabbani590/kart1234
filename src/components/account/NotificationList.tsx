"use client";

import Link from "next/link";
import { dateTime } from "@/lib/format-date";
import { useNotificationState } from "@/lib/store/notifications";
import { useRehydrate } from "@/lib/store/wishlist";
import type { AppNotification } from "@/lib/types-extras";
import { useT } from "@/lib/i18n";

const ICON: Record<AppNotification["kind"], string> = { order: "🛵", offer: "🏷️", wallet: "👛", system: "💚", help: "💬", reminder: "🧺" };

export function NotificationList({ items, onRead }: { items: AppNotification[]; onRead?: (ids: string[]) => void }) {
  useRehydrate(useNotificationState);
  const t = useT();
  const read = useNotificationState((s) => s.read);
  const store = useNotificationState();
  const markRead = (id: string) => {
    store.markRead(id);
    onRead?.([id]);
  };
  const markAll = (ids: string[]) => {
    store.markAll(ids);
    onRead?.(ids);
  };
  const unread = items.filter((n) => !read.includes(n.id)).length;

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-kart-muted">{unread ? t("{n} unread", { n: unread }) : t("You're all caught up")}</p>
        {unread > 0 && (
          <button type="button" onClick={() => markAll(items.map((n) => n.id))} className="text-sm font-bold text-kart-green hover:underline">
            {t("Mark all as read")}
          </button>
        )}
      </div>
      <ul className="overflow-hidden rounded-3xl border border-kart-line">
        {items.map((n) => {
          const isRead = read.includes(n.id);
          const inner = (
            <>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-kart-mint text-xl" aria-hidden>
                {ICON[n.kind]}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-[15px] ${isRead ? "font-semibold" : "font-extrabold"}`}>{t(n.title)}</p>
                <p className="text-sm text-kart-muted">{t(n.body)}</p>
                <p className="mt-1 text-xs text-kart-muted">{dateTime(n.at)}</p>
              </div>
              {!isRead && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-kart-green" aria-label={t("Unread")} />}
            </>
          );
          const cls = `flex gap-3 border-b border-kart-line p-4 last:border-b-0 ${isRead ? "bg-white" : "bg-kart-offwhite"}`;
          return (
            <li key={n.id}>
              {n.href ? (
                <Link href={n.href} onClick={() => markRead(n.id)} className={`${cls} hover:bg-kart-mint`}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
