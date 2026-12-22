import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { NeedLogin, OrderCard } from "@/components/account";
import { Empty, Loading, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { useSession } from "@/lib/session";

export default function Orders() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const { orders, error, load } = useOrders();
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));
  if (!loggedIn) return <NeedLogin title={t("My orders")} />;
  return (
    <Page title={t("My orders")} onRefresh={load}>
      {!orders && (error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />)}
      {orders?.length === 0 && <Empty icon="🧾" title={t("No orders yet")} action={t("Start shopping")} onAction={() => router.dismissTo("/")} />}
      {orders?.map((o) => <OrderCard key={o.id} order={o} />)}
    </Page>
  );
}
