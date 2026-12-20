import type { Metadata } from "next";
import { NotificationList } from "@/components/account/NotificationList";
import { PageTitle } from "@/components/content/PageTitle";
import { getNotifications } from "@/lib/api-extras";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const items = await getNotifications();
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Notifications" />
      <NotificationList items={items} />
    </div>
  );
}
