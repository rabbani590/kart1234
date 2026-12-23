import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CartBar } from "@/components/product";
import { Btn, Card, Icon, LinkRow, Txt } from "@/components/ui";
import { API_URL, APP_VERSION } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

export default function Account() {
  const t = useT();
  const top = useSafeAreaInsets().top;
  const { loggedIn, user, unread, refresh, refreshUnread, logout } = useSession();
  const { lang, setLang } = useLang();
  const links = useShop((s) => s.config?.links);
  const invite = useShop((s) => s.config?.promotions?.referral);
  useFocusEffect(useCallback(() => { void refresh(); void refreshUnread(); }, [refresh, refreshUnread]));
  const list = { padding: 0, gap: 0, overflow: "hidden" } as const;

  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={{ backgroundColor: C.green, paddingTop: top + 20, paddingHorizontal: 16, paddingBottom: 44, gap: 4 }}>
          {loggedIn ? (
            <Pressable onPress={() => router.push("/profile")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
                <Txt size={22} heavy color={C.greenDark}>{(user?.name || "K")[0].toUpperCase()}</Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={20} heavy color={C.white}>{user?.name || t("Add your name")}</Txt>
                <Txt color={C.mint}>{user ? `+91 ${user.phone}` : ""}</Txt>
              </View>
              <Icon name="chevron-forward" color={C.white} />
            </Pressable>
          ) : (
            <>
              <Txt size={22} heavy color={C.white}>{t("Welcome to Pakkinti Basket")}</Txt>
              <Txt color={C.mint}>{t("Log in to order, track and save your address.")}</Txt>
            </>
          )}
        </View>
        <View style={{ padding: 14, gap: 12, marginTop: -34 }}>
          {loggedIn ? (
            <Card style={{ flexDirection: "row", gap: 8, padding: 10 }}>
              {([["receipt-outline", "Orders", "/orders"], ["wallet-outline", "Wallet", "/wallet"], ["book-outline", "Khata", "/khata"]] as const).map(([icon, title, to]) => (
                <Pressable key={to} onPress={() => router.push(to)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 5, paddingVertical: 12, borderRadius: 12, backgroundColor: pressed ? C.mint2 : C.mint })}>
                  <Icon name={icon} size={25} color={C.greenDark} />
                  <Txt size={13} bold>{t(title)}</Txt>
                  {to === "/wallet" && <Txt size={12} color={C.greenDark} bold>{rupee(user?.wallet ?? 0)}</Txt>}
                </Pressable>
              ))}
            </Card>
          ) : (
            <Card><Btn title={t("Log in or sign up")} onPress={() => router.push("/login")} /></Card>
          )}
          {loggedIn && (
            <Card style={list}>
              <LinkRow icon="repeat" title={t("Daily deliveries")} sub={t("Milk and eggs every morning, tiffin every day")} onPress={() => router.push("/daily")} />
              <LinkRow icon="basket-outline" title={t("Running low?")} sub={t("Reminders before things finish")} onPress={() => router.push("/running-low")} />
              <LinkRow icon="list-outline" title={t("My regular list")} sub={t("Things you buy every month")} onPress={() => router.push("/regular")} />
              <LinkRow icon="people-outline" title={t("Family account")} sub={t("One shared wallet, with limits for each person")} onPress={() => router.push("/family")} />
              <LinkRow icon="location-outline" title={t("Saved addresses")} onPress={() => router.push("/addresses")} />
              <LinkRow icon="notifications-outline" title={t("Notifications")} sub={unread ? t("{n} new", { n: unread }) : undefined} onPress={() => router.push("/notifications")} />
            </Card>
          )}
          <Card style={list}>
            {invite && <LinkRow icon="person-add-outline" title={t("Invite friends")} sub={invite.referrerReward ? t("Get {amount} for each friend", { amount: rupee(invite.referrerReward) }) : t("Share your code")} onPress={() => router.push("/invite")} />}
            <LinkRow icon="people-circle-outline" title={t("Order with neighbours")} sub={t("Split the delivery charge")} onPress={() => router.push("/together")} />
            <LinkRow icon="gift-outline" title={t("Order for your parents")} onPress={() => router.push("/for-parents")} />
            <LinkRow icon="heart-outline" title={t("Wishlist")} onPress={() => router.push("/wishlist")} />
            <LinkRow icon="nutrition-outline" title={t("My food needs")} onPress={() => router.push("/diet")} />
            <LinkRow icon="pricetags-outline" title={t("Offers & coupons")} onPress={() => router.push("/coupons")} />
            <LinkRow icon="sunny-outline" title={t("Easy shopping help")} onPress={() => router.push("/easy")} />
          </Card>
          <Card style={list}>
            <LinkRow icon="language-outline" title={t("Language")} sub={lang === "en" ? "English" : "తెలుగు"} onPress={() => setLang(lang === "en" ? "te" : "en")}
              right={<Txt bold color={C.green}>{lang === "en" ? "తెలుగు" : "English"}</Txt>} />
            <LinkRow icon="call-outline" title={t("Help and contact")} sub={t("Call or WhatsApp the store")} onPress={() => router.push("/help")} />
            <LinkRow icon="chatbubble-ellipses-outline" title={t("Complaints")} sub={t("Write to us with photos and see our replies")} onPress={() => router.push("/complaints")} />
          </Card>
          <Card style={list}>
            <LinkRow icon="information-circle-outline" title={t("About Pakkinti Basket")} onPress={() => void Linking.openURL(`${API_URL}/about`)} />
            <LinkRow icon="document-text-outline" title={t("Terms of use")} onPress={() => void Linking.openURL(links?.terms ?? `${API_URL}/terms`)} />
            <LinkRow icon="lock-closed-outline" title={t("Privacy policy")} onPress={() => void Linking.openURL(links?.privacy ?? `${API_URL}/privacy`)} />
          </Card>
          {loggedIn && <Btn kind="plain" icon="log-out-outline" title={t("Log out")} onPress={() => void logout()} />}
          <Txt size={12} color={C.muted} center>Pakkinti Basket {APP_VERSION}</Txt>
        </View>
      </ScrollView>
      <CartBar aboveTabs />
    </View>
  );
}
