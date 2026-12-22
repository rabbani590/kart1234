import { router } from "expo-router";
import { View } from "react-native";
import { Grid } from "@/components/local";
import { CartBar } from "@/components/product";
import { Empty, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useProducts } from "@/lib/shop";
import { useWishlist } from "@/lib/wishlist";

export default function Wishlist() {
  const t = useT();
  const ids = useWishlist((s) => s.ids);
  const { byId } = useProducts();
  const items = ids.flatMap((id) => byId.get(id) ?? []);
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Wishlist")} sub={items.length ? t(items.length === 1 ? "{n} saved item" : "{n} saved items", { n: items.length }) : undefined}>
        {!items.length && <Empty icon="💚" title={t("Your wishlist is empty")} text={t("Tap the heart on any product to save it here.")} action={t("Start shopping")} onAction={() => router.dismissTo("/")} />}
        <Grid products={items} />
        <View style={{ height: 70 }} />
      </Page>
      <CartBar />
    </View>
  );
}
