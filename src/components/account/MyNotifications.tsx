"use client";

import { useEffect, useState } from "react";
import { NotificationList } from "@/components/account/NotificationList";
import { accountFetch } from "@/lib/account-fetch";
import { useLang, useT } from "@/lib/i18n";
import { useNotificationState } from "@/lib/store/notifications";
import { useUser } from "@/lib/store/user";
import type { AppNotification } from "@/lib/types-extras";

type ServerNotification = { id: string; kind: AppNotification["kind"]; title: string; body: string; at: number; orderId: string | null; complaintId: string | null; read: boolean };

// The logged-in customer's own messages from the server.
export function MyNotifications() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const phone = useUser((s) => s.user?.phone);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!phone) return;
    let gone = false;
    void accountFetch<{ notifications: ServerNotification[] }>(`/api/me/notifications?limit=50&lang=${lang}`).then((r) => {
      if (gone) return;
      setError(r.ok ? "" : r.error);
      if (!r.ok) return;
      const list = r.data.notifications;
      useNotificationState.getState().markAll([...new Set([...useNotificationState.getState().read, ...list.filter((n) => n.read).map((n) => n.id)])]);
      setItems(
        list.map((n) => ({
          id: n.id,
          kind: n.kind,
          title: n.title,
          body: n.body,
          at: new Date(n.at).toISOString(),
          ...(n.complaintId ? { href: `/account/complaints?id=${n.complaintId}` } : n.orderId ? { href: `/order/${n.orderId}` } : n.kind === "offer" ? { href: "/offers" } : n.kind === "wallet" ? { href: "/wallet" } : n.kind === "reminder" ? { href: "/running-low" } : {}),
        })),
      );
    });
    return () => {
      gone = true;
    };
  }, [phone, lang]);

  const note = "rounded-2xl bg-kart-offwhite px-4 py-8 text-center text-kart-muted";
  if (!phone)
    return (
      <div className={note}>
        <p>{t("Please log in to continue.")}</p>
        <button type="button" onClick={() => useUser.getState().setLoginOpen(true)} className="mt-3 rounded-xl bg-kart-green px-5 py-2.5 font-bold text-white hover:bg-kart-green-dark">
          {t("Login")}
        </button>
      </div>
    );
  if (error) return <p role="alert" className={note}>{t(error)}</p>;
  if (!items) return <div className="h-40 rounded-2xl bg-kart-offwhite" aria-hidden />;
  if (!items.length) return <p className={note}>{t("No messages yet. Updates about your orders will show here.")}</p>;
  return <NotificationList items={items} onRead={(ids) => void accountFetch("/api/me/notifications/read", { body: { ids } })} />;
}
