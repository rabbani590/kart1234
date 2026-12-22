import { router } from "expo-router";
import { Empty, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";

export default function NotFound() {
  const t = useT();
  return <Page title="Pakkinti Basket"><Empty icon="🧭" title={t("Page not found")} action={t("Go to home")} onAction={() => router.replace("/")} /></Page>;
}
