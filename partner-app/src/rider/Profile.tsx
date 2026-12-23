import { DeleteAccount, PrivacyLink } from "../Account";
import { useLang, useT } from "../i18n";
import { useSession } from "../session";
import { Button, Card, Chips, ErrorText, Heading, Line, Loading, Page, T } from "../ui";
import { useLoad } from "../usePoll";
import type { Profile } from "./types";

export function RiderProfile() {
  const t = useT();
  const { lang, setLang } = useLang();
  const { logout } = useSession();
  const { data, error, reload } = useLoad<{ rider: Profile }>("/api/rider/me");
  const r = data?.rider;
  return (
    <Page title={t("Profile")} onRefresh={reload}>
      <ErrorText text={error} />
      {!r && !error && <Loading />}
      {r && (
        <Card>
          <T bold size={20}>{r.name}</T>
          <Line k={t("Rider ID")} v={r.id} />
          <Line k={t("Phone number")} v={r.phone} />
          <Line k={t("Bike number")} v={r.vehicle || "–"} />
        </Card>
      )}
      <Heading>{t("Language")}</Heading>
      <Chips value={lang} onChange={setLang} options={[{ key: "en", label: "English" }, { key: "te", label: "తెలుగు" }]} />
      <T small muted>{t("To change your phone, bike number or PIN, ask the store.")}</T>
      <Button kind="danger" label={t("Log out")} onPress={logout} />
      <PrivacyLink />
      <DeleteAccount role="rider" />
    </Page>
  );
}
