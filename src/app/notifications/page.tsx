import type { Metadata } from "next";
import { MyNotifications } from "@/components/account/MyNotifications";
import { NotificationList } from "@/components/account/NotificationList";
import { PageTitle } from "@/components/content/PageTitle";
import { getNotifications } from "@/lib/api-extras";
import { SAMPLE_DATA } from "@/lib/sample-data";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default async function NotificationsPage() {
  const items = await getNotifications();
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Notifications" />
      {SAMPLE_DATA ? <NotificationList items={items} /> : <MyNotifications />}
    </div>
  );
}
