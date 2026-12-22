import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiPhoto } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { pickPhotos } from "@/lib/photos";
import { C } from "@/lib/theme";
import { COMPLAINT_PHOTOS } from "@/lib/website";
import { Btn, Icon, Txt } from "./ui";

/** Up to three photos from the camera or gallery. */
export function PhotoPicker({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const room = COMPLAINT_PHOTOS - photos.length;

  async function add(from: "camera" | "gallery") {
    setBusy(true);
    const r = await pickPhotos(from, room);
    setBusy(false);
    setError(r.error ?? "");
    if (r.photos.length) onChange([...photos, ...r.photos]);
  }

  return (
    <View style={{ gap: 10 }}>
      <Txt size={13} bold>{t("Photos (optional)")}</Txt>
      {(photos.length > 0 || busy) && (
        <View style={{ flexDirection: "row", gap: 12, paddingTop: 6 }}>
          {photos.map((p, i) => (
            <View key={i}>
              <Image source={{ uri: p }} accessibilityLabel={t("Photo {n}", { n: i + 1 })} style={{ width: 78, height: 78, borderRadius: 12, backgroundColor: C.offwhite }} />
              <Pressable onPress={() => onChange(photos.filter((_, j) => j !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Remove photo {n}", { n: i + 1 })}
                style={{ position: "absolute", top: -9, right: -9, width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
                <Icon name="close" size={17} />
              </Pressable>
            </View>
          ))}
          {busy && <View style={{ width: 78, height: 78, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.green} /></View>}
        </View>
      )}
      {room > 0 && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn small kind="soft" icon="camera-outline" style={{ flex: 1 }} title={t("Take a photo")} disabled={busy} onPress={() => void add("camera")} />
          <Btn small kind="soft" icon="image-outline" style={{ flex: 1 }} title={t("From gallery")} disabled={busy} onPress={() => void add("gallery")} />
        </View>
      )}
      {error ? <Txt size={13} bold color={C.red}>{t(error)}</Txt> : null}
    </View>
  );
}

/** Photos already sent. They need the customer's login, so they are fetched like any other answer. */
export function SentPhotos({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{ids.map((id, i) => <SentPhoto key={id} id={id} n={i + 1} />)}</View>;
}

function SentPhoto({ id, n }: { id: string; n: number }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [uri, setUri] = useState<string | null>();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    void apiPhoto(`/api/me/photos/${encodeURIComponent(id)}`).then((x) => !gone && setUri(x));
    return () => {
      gone = true;
    };
  }, [id]);
  const label = t("Photo {n}", { n });
  return (
    <>
      <Pressable disabled={!uri} onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={label}
        style={{ width: 88, height: 88, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: C.line, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" }}>
        {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} /> : uri === null ? <Icon name="image-outline" color={C.muted} /> : <ActivityIndicator color={C.green} />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          {uri ? <Image source={{ uri }} resizeMode="contain" accessibilityLabel={label} style={{ flex: 1 }} /> : null}
          <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Close")}
            style={{ position: "absolute", top: insets.top + 12, right: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
            <Icon name="close" size={24} />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}
