// Customers' photos of a problem. They need the store's login, so they are fetched, not linked.
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { serverBase } from "./api";
import { useSession } from "./session";
import { c } from "./theme";
import { Button, T } from "./ui";

async function load(path: string, token: string): Promise<string> {
  const res = await fetch(serverBase() + path, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(data);
  });
}

export function PrivatePhotos({ paths }: { paths: string[] }) {
  if (!paths.length) return null;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{paths.map((p, i) => <PrivatePhoto key={p} path={p} label={`Photo ${i + 1}`} />)}</View>;
}

function PrivatePhoto({ path, label }: { path: string; label: string }) {
  const token = useSession().session?.token ?? "";
  const insets = useSafeAreaInsets();
  const [uri, setUri] = useState<string | null>(); // null: could not be loaded
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    load(path, token).then((x) => !gone && setUri(x), () => !gone && setUri(null));
    return () => void (gone = true);
  }, [path, token]);
  return (
    <>
      <Pressable disabled={!uri} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label}
        style={{ width: 88, height: 88, borderRadius: 12, overflow: "hidden", backgroundColor: c.mint, alignItems: "center", justifyContent: "center" }}>
        {uri ? <Image source={{ uri }} style={{ width: 88, height: 88 }} resizeMode="cover" /> : uri === null ? <T small muted>No photo</T> : <ActivityIndicator color={c.green} />}
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <View style={{ flex: 1, backgroundColor: "#000", paddingTop: insets.top, paddingBottom: insets.bottom + 12 }}>
          {uri ? <Image source={{ uri }} accessibilityLabel={label} style={{ flex: 1 }} resizeMode="contain" /> : null}
          <Button kind="plain" style={{ marginHorizontal: 16 }} label="Close" onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </>
  );
}
