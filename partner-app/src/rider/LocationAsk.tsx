// Said before the phone asks for location. Google Play requires it for an app that reads the location
// while another app is open, with these words: "location" and "even when the app is closed or not in use".
import { useT } from "../i18n";
import { Button, Row, Sheet, T } from "../ui";

export function LocationAsk({ open, onAnswer }: { open: boolean; onAnswer: (yes: boolean) => unknown }) {
  const t = useT();
  return (
    <Sheet title={t("Share your location?")} open={open} onClose={() => onAnswer(false)}>
      <T>{t("Pakkinti Basket Partner collects your location to show the customer where their order is, even when the app is closed or not in use, such as while you follow Google Maps.")}</T>
      <T>{t("This happens only from the time you pick up an order until you deliver it. You see a notification all that time. Your location is also used to show you on the map in this app.")}</T>
      <T muted>{t("You can deliver without it.")}</T>
      <Row>
        <Button kind="plain" label={t("Not now")} style={{ flex: 1 }} onPress={() => onAnswer(false)} />
        <Button label={t("Continue")} style={{ flex: 2 }} onPress={() => onAnswer(true)} />
      </Row>
    </Sheet>
  );
}
