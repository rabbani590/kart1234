import type { ReactNode } from "react";
import { DeleteAccount, PrivacyLink } from "../Account";
import { ChangePassword } from "../Login";
import { useNav } from "../nav";
import { isMainStore, useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Page, Pill, Row, T } from "../ui";
import type { useLoad } from "../usePoll";
import { Coming } from "./Coming";
import { Hours } from "./Hours";
import { KhataList } from "./Khata";
import { Refunds } from "./Refunds";
import { Riders } from "./Riders";
import { SalesReport } from "./SalesReport";
import { ShopMoney } from "./ShopMoney";
import { ShopSettings } from "./ShopSettings";
import type { Home } from "./types";

export function More({ home }: { home: ReturnType<typeof useLoad<Home>> }) {
  const nav = useNav();
  const { logout, session } = useSession();
  const w = home.data?.waiting;
  const item = (icon: string, title: string, screen: ReactNode, badge?: number) => (
    <Card label={title} onPress={() => nav.open(screen)}>
      <Row>
        <T size={24}>{icon}</T>
        <T bold style={{ flex: 1 }}>{title}</T>
        {!!badge && <Pill tone="bad" text={String(badge)} />}
        <T bold color={c.muted}>›</T>
      </Row>
    </Card>
  );
  return (
    <Page title="More">
      {(isMainStore(session!) || !session!.kind || session!.kind === "restaurant") && item(session!.kind ? "🍱" : "🥛", "Daily deliveries", <Coming />)}
      {item("🛵", "Riders", <Riders />)}
      {item("📈", "Sales", <SalesReport />)}
      {session!.kind && item("💰", "Money", <ShopMoney />)}
      {isMainStore(session!) && item("📒", "Khata", <KhataList onChange={home.reload} />, w?.khataRequests)}
      {item("↩️", "Refund requests", <Refunds onChange={home.reload} />, w?.refundRequests)}
      {isMainStore(session!) && item("🕒", "Hours and areas", <Hours onChange={home.reload} />)}
      {session!.kind && item("🕒", "Shop details and hours", <ShopSettings onChange={home.reload} />)}
      {/* Known only when the server has per-store logins; the older shared login can't change its password here. */}
      {session!.mustChangePassword !== undefined && item("🔑", "Change password", <ChangePassword />)}
      <Button kind="danger" label="Log out" onPress={logout} />
      <PrivacyLink />
      <DeleteAccount role="store" />
    </Page>
  );
}
