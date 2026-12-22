import { useEffect, useState } from "react";
import { View } from "react-native";
import { Btn, Card, Field, goBack, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useCart, useCartLines } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { Coupon } from "@/lib/types";

export default function Coupons() {
  const t = useT();
  const { subtotal } = useCartLines();
  const setCoupon = useCart((s) => s.setCoupon);
  const [list, setList] = useState<Coupon[] | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    void api<{ coupons: Coupon[] }>("/api/coupons").then((r) => (r.ok ? setList(r.data.coupons) : setError(r.error)));
  }, []);

  // The cart then shows the saving, or the reason it can't be used.
  const use = (c: string) => {
    setCoupon(c.trim().toUpperCase());
    goBack();
  };

  return (
    <Page title={t("Coupons")}>
      <Card>
        <Field label={t("Have a code?")} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
        <Btn small title={t("Apply")} disabled={!code.trim()} onPress={() => use(code)} />
      </Card>
      <Txt size={13} color={C.muted}>{t("Each coupon works once.")}</Txt>
      {error ? <Notice kind="error">{t(error)}</Notice> : !list ? <Loading /> : !list.length ? <Txt color={C.muted}>{t("There are no offers right now.")}</Txt> : list.map((c) => {
        const more = c.minOrder - subtotal;
        return (
          <Card key={c.code}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ alignSelf: "flex-start", borderWidth: 1.5, borderStyle: "dashed", borderColor: C.green, borderRadius: 8, backgroundColor: C.mint, paddingHorizontal: 8, paddingVertical: 3 }}><Txt size={13} heavy color={C.greenDark}>{c.code}</Txt></View>
                <Txt size={15} bold>{t(c.title)}</Txt>
                <Txt size={12} color={C.muted}>{t(c.description)}</Txt>
                {!c.used && more > 0 && <Txt size={12} bold color={C.amber}>{t("Add {amount} more to use this", { amount: rupee(more) })}</Txt>}
              </View>
              <Btn small kind="soft" title={t(c.used ? "Used" : "Apply")} disabled={c.used || more > 0} onPress={() => use(c.code)} />
            </View>
          </Card>
        );
      })}
    </Page>
  );
}
