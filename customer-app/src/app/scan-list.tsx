import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import { ListReader } from "@/components/list-reader";
import type { ReaderJob, ReaderMessage } from "@/components/list-reader.types";
import { AddListButton, ListRows, TypeList, useList } from "@/components/list";
import { Btn, Card, Chip, Notice, Page, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { readList } from "@/lib/website";

const LANGS: { label: string; langs: ReaderJob["langs"] }[] = [
  { label: "English + Telugu", langs: ["eng", "tel"] },
  { label: "English", langs: ["eng"] },
  { label: "Telugu", langs: ["tel"] },
];

const TIPS = [
  "One item per line, with the amount: “Rice 5 kg”",
  "Clear block letters in dark pen work best; joined-up writing is harder to read",
  "Good light, paper flat, photo straight from above",
  "First time only: the reader downloads about 5 MB",
];

/** Take a photo of a handwritten or printed list; Pakkinti Basket reads it and the customer checks each line. */
export default function ScanList() {
  const t = useT();
  const te = useLang((s) => s.lang) === "te";
  const list = useList();
  const [langs, setLangs] = useState(0);
  const [photo, setPhoto] = useState<string | null>(null);
  const [job, setJob] = useState<ReaderJob | null>(null);
  const [progress, setProgress] = useState<ReaderMessage["progress"]>();
  const [error, setError] = useState("");

  async function pick(from: "camera" | "gallery") {
    setError("");
    try {
      if (from === "camera") {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return setError("Allow the camera for Pakkinti Basket in your phone's settings, or pick a photo from the gallery.");
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], base64: true, quality: 0.6 };
      const r = await (from === "camera" ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
      const a = r.assets?.[0];
      if (r.canceled || !a?.base64) return;
      setPhoto(a.uri);
      setProgress(undefined);
      setJob({ photo: a.base64.replace(/^data:.*?,/, ""), langs: LANGS[langs].langs });
    } catch {
      setError("We couldn't open that photo. Please try another one.");
    }
  }

  function onReader(m: ReaderMessage) {
    if (m.progress) return setProgress(m.progress);
    setJob(null);
    if (m.failed) return setError("The list reader couldn't load. Check your internet connection and try again, or type your list below.");
    fromText(m.text ?? "", "We couldn't read any words in this photo. Try again in brighter light, or type your list below.");
  }

  function fromText(text: string, nothing: string) {
    const lines = readList(text);
    setError(lines.length ? "" : nothing);
    list.add(lines);
  }

  const missed = list.rows.filter((r) => !r.pick).length;
  return (
    <Page title={t("Shop from your list")} sub={t("Snap your handwritten list, Pakkinti AI adds the items")} footer={list.count && !job ? <AddListButton list={list} /> : undefined}>
      {job && <ListReader job={job} onMessage={onReader} />}
      <Card style={{ backgroundColor: C.greenDark, borderColor: C.greenDark, gap: 12 }}>
        <Txt color={C.white}>{t("Take a photo of your shopping list. We read it, match each line to a product and you check it before adding to cart.")}</Txt>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn style={{ flex: 1 }} kind="plain" icon="camera" disabled={!!job} title={t("Take photo")} onPress={() => void pick("camera")} />
          <Btn style={{ flex: 1 }} kind="plain" icon="images-outline" disabled={!!job} title={t("From gallery")} onPress={() => void pick("gallery")} />
        </View>
      </Card>
      {error ? <Notice kind="warn">{t(error)}</Notice> : null}
      {photo && (job || list.rows.length > 0) && <Image source={{ uri: photo }} accessibilityLabel={t("Your list")} resizeMode="contain" style={{ width: "100%", height: job ? 280 : 130, borderRadius: 14, backgroundColor: C.line }} />}
      {job ? (
        <View style={{ alignItems: "center", gap: 8 }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={C.green} />
          <Txt bold>{progress?.stage === "reading" ? t("Reading your list… {n}%", { n: progress.pct }) : t("Getting the list reader ready…")}</Txt>
          <Txt size={12} color={C.muted}>{t("This takes 5 to 20 seconds on a phone.")}</Txt>
          <Btn small kind="plain" title={t("Cancel")} onPress={() => setJob(null)} />
        </View>
      ) : list.rows.length > 0 ? (
        <>
          <Txt bold>{t("Found {n} of {total} lines. Check them before adding.", { n: list.rows.length - missed, total: list.rows.length })}</Txt>
          <Txt size={12} color={C.muted}>{t("Tap ✎ to fix a line we read wrong. Items marked “Check” are our best guess.")}</Txt>
          <ListRows list={list} label="We read:" />
          <TypeList label={t("Missed something? Add it here")} placeholder={te ? "చక్కెర 1 కేజీ" : "Sugar 1 kg"} button={t("Add line")} onSubmit={(x) => fromText(x, "")} />
        </>
      ) : (
        <>
          <Txt bold>{t("My list is written in")}</Txt>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {LANGS.map((l, i) => <Chip key={l.label} title={t(l.label)} on={i === langs} onPress={() => setLangs(i)} />)}
          </View>
          <Card>
            <Txt bold>💡 {t("For the best reading")}</Txt>
            {TIPS.map((x) => <Txt key={x} size={13} color={C.muted}>• {t(x)}</Txt>)}
          </Card>
          <TypeList lines label={t("No photo? Type or paste your list")} placeholder={te ? "బియ్యం 5 కేజీ\nఉల్లిపాయలు 2 కేజీ\nపాలు 2" : "Rice 5 kg\nOnions 2 kg\nMilk 2"} button={t("Read my list")} onSubmit={(x) => fromText(x, "Nothing to add yet")} />
        </>
      )}
    </Page>
  );
}
