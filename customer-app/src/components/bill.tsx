import { View } from "react-native";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { Fee } from "@/lib/types";
import { Card, Txt } from "./ui";

type BillData = { subtotal: number; delivery: number; handling: number; fees?: Fee[]; discount?: number; coupon?: string | null; groupPrice?: boolean; tip?: number; total: number; saved: number; packRefund?: number };

export function Bill({ bill: b, pickup }: { bill: BillData; pickup?: boolean }) {
  const t = useT();
  const Line = ({ label, value, green, free }: { label: string; value: string; green?: boolean; free?: boolean }) => (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Txt style={{ flex: 1 }} color={C.muted}>{label}</Txt>
      <Txt bold={green || free} color={green || free ? C.green : C.ink}>{value}</Txt>
    </View>
  );
  return (
    <Card>
      <Txt size={16} heavy>{t("Bill details")}</Txt>
      <Line label={t("Items total")} value={rupee(b.subtotal)} />
      {!pickup && <Line label={t("Delivery fee")} value={b.delivery ? rupee(b.delivery) : t("FREE")} free={!b.delivery} />}
      {b.handling > 0 && <Line label={t("Handling charge")} value={rupee(b.handling)} />}
      {b.fees?.map((f) => <Line key={f.key} label={t(f.label)} value={rupee(f.amount)} />)}
      {b.discount ? <Line label={b.groupPrice ? `${t("Gym group price")} (${b.coupon})` : b.coupon ? t("Coupon {code}", { code: b.coupon }) : t("Discount")} value={`−${rupee(b.discount)}`} green /> : null}
      {b.tip ? <Line label={t("Delivery tip")} value={rupee(b.tip)} /> : null}
      <View style={{ height: 1, backgroundColor: C.line, marginVertical: 2 }} />
      <View style={{ flexDirection: "row" }}>
        <Txt size={17} heavy style={{ flex: 1 }}>{t("Total")}</Txt>
        <Txt size={17} heavy>{rupee(b.total)}</Txt>
      </View>
      {b.packRefund ? <Line label={t("Refund for items not in your order")} value={`−${rupee(b.packRefund)}`} green /> : null}
      {b.saved > 0 && <Txt size={13} bold color={C.green}>🎉 {t("You save {amount}", { amount: rupee(b.saved) })}</Txt>}
    </Card>
  );
}
