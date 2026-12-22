// One photo with its buttons: camera, gallery, and see or remove.
import { useState, type ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { useT } from "./i18n";
import { canUseCamera, takePhoto, type Photo } from "./photo";
import { c } from "./theme";
import { Button, Card, ErrorText, Row, T, useAction } from "./ui";

export function Thumb({ uri, icon, size = 64, label }: { uri?: string; icon: string; size?: number; label?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: 12, overflow: "hidden", backgroundColor: c.mint, alignItems: "center", justifyContent: "center" }}>
      {uri ? <Image source={{ uri }} accessibilityLabel={label} style={{ width: size, height: size }} resizeMode="cover" /> : <Text style={{ fontSize: size * 0.5 }}>{icon}</Text>}
    </View>
  );
}

export function PhotoBox({ title, hint, uri, icon = "📷", state, longest, onPick, onRemove, children }: {
  title: string; hint?: string; uri?: string; icon?: string; state?: ReactNode; longest?: number; onPick: (p: Photo) => Promise<unknown>; onRemove?: () => Promise<unknown>; children?: ReactNode;
}) {
  const t = useT();
  const { error, run } = useAction();
  const [busy, setBusy] = useState(false);
  const pick = (from: "camera" | "gallery") =>
    run(async () => {
      const p = await takePhoto(from, longest);
      if (!p) return;
      setBusy(true);
      try {
        await onPick(p);
      } finally {
        setBusy(false);
      }
    });
  return (
    <Card>
      <Row>
        <Thumb uri={uri} icon={icon} label={title} />
        <View style={{ flex: 1, gap: 2 }}>
          <T bold>{title}</T>
          {hint ? <T small muted>{hint}</T> : null}
          {busy ? <T small bold color={c.greenDark}>{t("Uploading…")}</T> : state}
        </View>
      </Row>
      <Row style={{ flexWrap: "wrap" }}>
        {canUseCamera && <Button kind="plain" style={{ flexGrow: 1 }} disabled={busy} label={`📷 ${t("Take photo")}`} onPress={() => pick("camera")} />}
        <Button kind="plain" style={{ flexGrow: 1 }} disabled={busy} label={`🖼️ ${t(canUseCamera ? "From gallery" : "Choose photo")}`} onPress={() => pick("gallery")} />
        {onRemove && <Button kind="danger" disabled={busy} label={t("Remove")} onPress={() => run(onRemove)} />}
      </Row>
      {children}
      <ErrorText text={error} />
    </Card>
  );
}
