// Ratings from customers, rating a delivered order, and its receipt.
import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, View } from "react-native";
import { api, siteUrl } from "@/lib/api";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { C } from "@/lib/theme";
import { Btn, Card, Emoji, Field, Icon, Loading, Notice, Sheet, Txt } from "./ui";

const GOLD = "#F5A623";
const STARS = [1, 2, 3, 4, 5];

function Stars({ n }: { n: number }) {
  const t = useT();
  return (
    <View style={{ flexDirection: "row" }} accessible accessibilityRole="image" accessibilityLabel={t("{n} out of 5 stars", { n })}>
      {STARS.map((i) => <Icon key={i} name="star" size={15} color={i <= n ? GOLD : C.line} />)}
    </View>
  );
}

/** "★ 4.6 (12)", or nothing while nobody has rated it. */
export function RatingText({ of: x }: { of: { rating?: number; ratingCount?: number } }) {
  if (!x.ratingCount) return null;
  return <Txt size={12} color={C.muted}><Txt size={12} bold color={C.greenDark}>★ {(x.rating ?? 0).toFixed(1)}</Txt> ({x.ratingCount.toLocaleString("en-IN")})</Txt>;
}

type Review = { id: string; name: string | null; stars: number; text: string; at: number };
type Reviews = { rating: number; ratingCount: number; stars: Record<string, number>; reviews: Review[]; total: number };
const PAGE = 5;

/** What customers who bought it said. Shows nothing until there is a real rating. */
export function ReviewList({ kind, id }: { kind: "product" | "shop"; id: number | string }) {
  const t = useT();
  const url = `/api/${kind}s/${encodeURIComponent(id)}/reviews?limit=${PAGE}`;
  const [got, setGot] = useState<{ url: string; page: Reviews } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stale = false;
    void api<Reviews>(url).then((r) => !stale && r.ok && setGot({ url, page: r.data }));
    return () => {
      stale = true;
    };
  }, [url]);
  const page = got?.url === url ? got.page : null;
  if (!page?.ratingCount) return null;

  async function more() {
    if (!page) return;
    setBusy(true);
    const r = await api<Reviews>(`${url}&offset=${page.reviews.length}`);
    setBusy(false);
    if (r.ok) setGot({ url, page: { ...page, reviews: [...page.reviews, ...r.data.reviews.filter((x) => !page.reviews.some((y) => y.id === x.id))] } });
  }

  return (
    <Card style={{ gap: 12 }}>
      <Txt size={16} heavy accessibilityRole="header">{t("Ratings and reviews")}</Txt>
      <View style={{ flexDirection: "row", gap: 18, alignItems: "center" }}>
        <View style={{ gap: 2 }}>
          <Txt size={32} heavy>{page.rating.toFixed(1)}</Txt>
          <Stars n={Math.round(page.rating)} />
          <Txt size={12} color={C.muted}>{t(page.ratingCount === 1 ? "{n} rating" : "{n} ratings", { n: page.ratingCount })}</Txt>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          {[5, 4, 3, 2, 1].map((n) => (
            <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Txt size={12} bold>{n}★</Txt>
              <View style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: C.line, overflow: "hidden" }}>
                <View style={{ width: `${(100 * (page.stars[n] ?? 0)) / page.ratingCount}%`, height: 7, backgroundColor: GOLD }} />
              </View>
              <Txt size={12} color={C.muted}>{page.stars[n] ?? 0}</Txt>
            </View>
          ))}
        </View>
      </View>
      {page.reviews.map((r) => (
        <View key={r.id} style={{ gap: 3, borderTopWidth: 1, borderColor: C.line, paddingTop: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Stars n={r.stars} />
            <Txt size={13} bold>{r.name ?? t("Customer")}</Txt>
          </View>
          {r.text ? <Txt>{r.text}</Txt> : null}
        </View>
      ))}
      {page.reviews.length < page.total && <Btn small kind="plain" title={t("Show more reviews")} busy={busy} onPress={() => void more()} />}
    </Card>
  );
}

type Given = { stars: number | null; text: string };
type OrderReview = {
  rated: boolean;
  products: ({ productId: number; name: string; icon: string; unit: string } & Given)[];
  store: { id: string; name: string } & Given;
  rider: ({ name: string } & Given) | null;
};
type Draft = Record<string, { stars: number; text: string }>;
const keyOf = (productId: number) => `p${productId}`;
const WORDS = ["", "Very bad", "Bad", "Okay", "Good", "Very good"];

function draftOf(r: OrderReview): Draft {
  const one = (g: Given) => ({ stars: g.stars ?? 0, text: g.text });
  return { store: one(r.store), ...(r.rider ? { rider: one(r.rider) } : {}), ...Object.fromEntries(r.products.map((p) => [keyOf(p.productId), one(p)])) };
}

/** Stars for the store, the rider and each item of a delivered order. */
export function RateSheet({ orderId, onClose, onSaved }: { orderId: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const unit = useUnit();
  const url = `/api/orders/${orderId}/review`;
  const [review, setReview] = useState<OrderReview | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [state, setState] = useState<"edit" | "saving" | "done">("edit");
  const [error, setError] = useState("");
  useEffect(() => {
    void api<{ review: OrderReview }>(url).then((r) => {
      if (!r.ok) return setError(r.error);
      setReview(r.data.review);
      setDraft(draftOf(r.data.review));
    });
  }, [url]);

  const set = (key: string, change: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...change } }));

  async function save() {
    if (!review) return;
    setError("");
    const before = draftOf(review);
    // Only what changed: an old rating of the same item keeps its date.
    const changed = (key: string) => (draft[key].stars && (draft[key].stars !== before[key].stars || draft[key].text.trim() !== before[key].text) ? draft[key] : undefined);
    const body = {
      products: review.products.flatMap((p) => {
        const c = changed(keyOf(p.productId));
        return c ? [{ productId: p.productId, ...c }] : [];
      }),
      store: changed("store"),
      rider: review.rider ? changed("rider") : undefined,
    };
    if (!body.products.length && !body.store && !body.rider) return onClose();
    setState("saving");
    const r = await api(url, { method: "PUT", body });
    if (!r.ok) {
      setError(r.error);
      return setState("edit");
    }
    setState("done");
    onSaved();
  }

  const row = (key: string, icon: string, title: string, hint: string) => {
    const d = draft[key];
    return (
      <View key={key} style={{ gap: 6, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Emoji size={26}>{icon}</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold>{title}</Txt>
            {hint ? <Txt size={12} color={C.muted}>{hint}</Txt> : null}
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }} accessibilityRole="radiogroup" accessibilityLabel={title}>
          {STARS.map((i) => (
            <Pressable key={i} onPress={() => set(key, { stars: i })} accessibilityRole="radio" accessibilityState={{ checked: d.stars === i }} accessibilityLabel={`${title}, ${t("{n} out of 5 stars", { n: i })}: ${t(WORDS[i])}`} style={{ padding: 5 }}>
              <Icon name={i <= d.stars ? "star" : "star-outline"} size={32} color={i <= d.stars ? GOLD : C.muted} />
            </Pressable>
          ))}
          {d.stars > 0 && <Txt size={13} bold color={C.muted} style={{ flex: 1, marginLeft: 6 }}>{t(WORDS[d.stars])}</Txt>}
        </View>
        {d.stars > 0 && <Field label={t("Comment (optional)")} accessibilityLabel={`${t("Comment (optional)")}: ${title}`} value={d.text} maxLength={500} multiline onChangeText={(text) => set(key, { text })} />}
      </View>
    );
  };

  return (
    <Sheet open title={t("Rate this order")} onClose={onClose}>
      {state === "done" ? (
        <View style={{ alignItems: "center", gap: 12, paddingVertical: 12 }}>
          <Emoji size={48}>🙏</Emoji>
          <Txt bold center>{t("Thank you! Your rating is saved.")}</Txt>
          <Btn title={t("Done")} onPress={onClose} style={{ alignSelf: "stretch" }} />
        </View>
      ) : review ? (
        <>
          {row("store", "🏪", review.store.name, t("Packing and quality"))}
          {review.rider && row("rider", "🛵", review.rider.name, t("Your delivery partner"))}
          {review.products.map((p) => row(keyOf(p.productId), p.icon, t(p.name), p.unit ? unit(p.unit) : ""))}
          <Txt size={12} color={C.muted}>{t("Comments on items and shops are shown to other customers with your first name.")}</Txt>
        </>
      ) : !error && <Loading />}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {review && state !== "done" && <Btn title={t("Save rating")} busy={state === "saving"} disabled={!Object.values(draft).some((d) => d.stars > 0)} onPress={() => void save()} />}
    </Sheet>
  );
}

/** Opens the order's receipt (a PDF) in the phone's browser, which can save or share it. */
export function ReceiptButton({ orderId }: { orderId: string }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    setBusy(true);
    setError("");
    const r = await api<{ url: string }>(`/api/orders/${orderId}/receipt?lang=${lang}`, { method: "POST" });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (Platform.OS === "web") window.location.assign(r.data.url); // it downloads; a new tab would be blocked here
    else await Linking.openURL(siteUrl() + r.data.url).catch(() => setError("Something went wrong. Please try again."));
  }
  return (
    <>
      <Btn kind="plain" icon="download-outline" title={t("Download receipt")} busy={busy} onPress={() => void open()} />
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
    </>
  );
}
