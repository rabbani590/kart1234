// A local shop's own items: the list, the add and edit form, and the ready list to copy from.
import { useState } from "react";
import { View } from "react-native";
import { suggestEmojis } from "../emoji/emoji-library";
import { rupee } from "../format";
import { photoSrc } from "../api";
import { PhotoBox, Thumb } from "../PhotoBox";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Chips, Empty, ErrorText, Field, Loading, Note, OnOff, Page, Pill, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { EmojiPicker } from "./EmojiPicker";
import { AddMany, ChangePrices } from "./ManyItems";
import { factsDraft, fromFacts, isHealthy } from "./healthy";
import { drafts, draftsReady, FactFields, fromDrafts, HealthyRows, OptionRows } from "./Options";
import { useSettled } from "./Stock";
import type { ReadyItem, ShopItem, ShopItems as Loaded } from "./types";

const LOW = 5; // same as the server's low-stock line
const PAGE = 40;
const MAX = 200; // the most the server sends at once
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 6);

export function ShopItems() {
  const nav = useNav();
  const { call, session } = useSession();
  const { error: saveError, run } = useAction();
  const [q, setQ] = useState("");
  const [show, setShow] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const [saved, setSaved] = useState("");
  const search = useSettled(q.trim());
  const filter = search ? `&q=${encodeURIComponent(search)}` : show === "low" ? "&lowStock=1" : show === "all" ? "" : `&section=${encodeURIComponent(show.slice(2))}`;
  const { data, error, reload } = useLoad<Loaded>(`/api/owner/products?limit=${limit}${filter}`, 60_000);
  const [sections, setSections] = useState<string[]>([]);
  if (data && data.sections.join("|") !== sections.join("|")) setSections(data.sections); // keep the chips while another list loads

  const done = async (message: string) => {
    setSaved(message);
    await reload();
  };
  const open = (item?: ShopItem) => {
    setSaved("");
    nav.open(<ItemForm item={item} sections={[...new Set([...sections, ...(data?.kind.sections ?? [])])]} done={done} />);
  };
  const setAvailable = async (p: ShopItem, available: boolean) => {
    setSaved("");
    await run(() => call("PATCH", `/api/owner/products/${p.id}`, { available }));
    await reload();
  };
  return (
    <Page
      title="Items"
      onRefresh={reload}
      right={<Button kind="plain" label="+ Item" onPress={() => open()} style={{ minHeight: 36 }} />}
      top={
        <>
          <Field placeholder="Search your items" value={q} onChangeText={setQ} autoCorrect={false} />
          {!search && (
            <Chips
              value={show}
              onChange={(k) => {
                setShow(k);
                setLimit(PAGE);
              }}
              options={[{ key: "all", label: "All" }, { key: "low", label: session!.kind === "restaurant" ? "⚠️ Sold out" : "⚠️ Low stock" }, ...sections.map((x) => ({ key: `s:${x}`, label: x }))]}
            />
          )}
        </>
      }
    >
      <Row>
        <Button kind="plain" label="⬆ Add many" style={{ flex: 1 }} onPress={() => nav.open(<AddMany done={done} />)} />
        {!!data?.total && <Button kind="plain" label="₹ Change prices" style={{ flex: 1 }} onPress={() => nav.open(<ChangePrices param="section" groups={sections.map((x) => ({ key: x, label: x }))} done={done} />)} />}
      </Row>
      <ErrorText text={saveError || error} />
      {saved ? <Note>{saved}</Note> : null}
      {!data && !error && <Loading />}
      {data && data.total > 0 && <T small muted>{data.total} {data.total === 1 ? "item" : "items"}</T>}
      {data?.items.length === 0 && (
        <>
          <Empty icon={data.kind.icon} text={search ? "No item with that name." : show === "all" ? "Add your first item, so customers can order it." : "Nothing here."} />
          {!search && show === "all" && <Button big label="Add an item" onPress={() => open()} />}
        </>
      )}
      {data?.items.map((p) => (
        <Card key={p.id}>
          <Row>
            <Thumb uri={photoSrc(p.photo)} icon={p.icon} size={52} label={p.name} />
            <View style={{ flex: 1 }}>
              <T bold>{p.name}</T>
              <T small muted>{[...(p.sizes?.length ? p.sizes.map((s) => `${s.name} ${rupee(s.price)}${s.off ? " (sold out)" : ""}`) : [p.unit, rupee(p.price) + (p.mrp > p.price ? ` (MRP ${rupee(p.mrp)})` : "")]), p.veg === undefined ? "" : p.veg ? "🟢 Veg" : "🔴 Non-veg", p.tiffin?.length ? `🍱 Daily ${p.tiffin.join(" and ")}` : ""].filter(Boolean).join(" · ")}</T>
              {p.addons?.length ? <T small muted>Add-ons: {p.addons.map((a) => `${a.name}${a.off ? " (sold out)" : ""}`).join(", ")}</T> : null}
              {p.rx ? <Pill tone="quiet" text="Not sold online" /> : p.pending ? <Pill tone="warn" text="Waiting for approval" /> : null}
            </View>
            <Button kind="plain" label="Edit" onPress={() => open(p)} />
          </Row>
          {!p.counted ? (
            <Row style={{ justifyContent: "space-between" }}>
              <T small bold color={p.available ? c.greenDark : c.red}>{p.available ? "Available" : "Sold out"}</T>
              <OnOff label={`${p.name} available`} value={p.available} onChange={(on) => setAvailable(p, on)} />
            </Row>
          ) : (
            <Pill text={p.stock <= 0 ? "Out of stock" : `${p.stock} left`} tone={p.stock <= 0 ? "bad" : p.stock <= LOW ? "warn" : "good"} />
          )}
        </Card>
      ))}
      {data && data.total > data.items.length && (limit < MAX ? <Button kind="plain" label="Show more" onPress={() => setLimit(Math.min(MAX, limit + PAGE))} /> : <T small muted center>Search to find the rest.</T>)}
    </Page>
  );
}

function ItemForm({ item, sections, done }: { item?: ShopItem; sections: string[]; done: (message: string) => Promise<void> }) {
  const { call, session } = useSession();
  const nav = useNav();
  const { error, run } = useAction();
  const restaurant = session!.kind === "restaurant";
  const medical = session!.kind === "medical";
  const wasCounted = !!item?.counted;
  const [f, setF] = useState({
    name: item?.name ?? "",
    section: item?.subcategory ?? "",
    unit: item?.unit ?? (restaurant ? "1 plate" : ""),
    price: item ? String(item.price) : "",
    mrp: item && item.mrp > item.price ? String(item.mrp) : "",
    description: item?.description ?? "",
  });
  const [picked, setPicked] = useState(item?.icon ?? ""); // the emoji follows the name until one is chosen
  const [counted, setCounted] = useState(item ? wasCounted : !restaurant);
  const [stock, setStock] = useState(item && wasCounted ? String(item.stock) : "");
  const [available, setAvailable] = useState(item ? item.available : true);
  const [veg, setVeg] = useState(item?.veg === undefined ? "" : item.veg ? "yes" : "no");
  const [rx, setRx] = useState(item?.rx === undefined ? "" : item.rx ? "yes" : "no");
  const [photo, setPhoto] = useState({ id: item?.photo ?? "", uri: photoSrc(item?.photo) });
  const [sizes, setSizes] = useState(() => drafts(item?.sizes));
  const [addons, setAddons] = useState(() => drafts(item?.addons));
  const [facts, setFacts] = useState(() => factsDraft(item?.nutrition));
  const [jain, setJain] = useState(item?.food?.jain === undefined ? "" : item.food.jain ? "yes" : "no");
  const [peanuts, setPeanuts] = useState<string>(item?.food?.peanuts ?? "");
  const [tiffin, setTiffin] = useState(item?.tiffin ?? []);
  const [askDelete, setAskDelete] = useState(false);
  const icon = picked || (suggestEmojis(f.name, 1)[0] ?? "🛒");
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  const missing = [
    !f.name.trim() && "name",
    !f.section.trim() && "section",
    !sizes.length && !f.unit.trim() && "size",
    !sizes.length && !Number(f.price) && "price",
    !draftsReady(sizes, false) && "a name and price for each size",
    !draftsReady(addons, true) && "a name and price for each add-on",
    addons.some((a) => a.name === "Extra protein" && a.veg === undefined) && "veg or non-veg for the extra protein",
    counted && stock === "" && "stock",
    restaurant && !veg && "veg or non-veg",
    medical && !rx && "prescription",
  ].filter(Boolean);
  const save = async () => {
    const count = counted ? { stock: Number(stock) } : { available };
    // An edit sends the count only when it was changed, so an order placed meanwhile isn't undone.
    const same = !!item && (counted ? wasCounted && Number(stock) === item.stock : !wasCounted && available === item.available);
    const body = {
      name: f.name.trim(),
      section: f.section.trim(),
      unit: f.unit.trim() || sizes[0].name.trim(),
      description: f.description.trim(),
      icon,
      ...(photo.id !== (item?.photo ?? "") ? { photo: photo.id } : {}),
      ...(sizes.length ? {} : { price: Number(f.price), mrp: Number(f.mrp || f.price) }), // with sizes, the prices are on them
      ...(medical ? {} : { sizes: fromDrafts(sizes), addons: fromDrafts(addons) }),
      ...(same ? {} : count),
      ...(veg ? { veg: veg === "yes" } : {}),
      ...(rx ? { rx: rx === "yes" } : {}),
      ...(restaurant
        ? {
            tiffin,
            ...(sizes.length ? {} : { nutrition: fromFacts(facts, item?.sizes?.length ? null : item?.nutrition) }), // with sizes, each has its own
            food: { ...item?.food, jain: jain && veg !== "no" ? jain === "yes" : null, peanuts: peanuts || null },
          }
        : {}),
    };
    if (await run(() => (item ? call("PATCH", `/api/owner/products/${item.id}`, body) : call("POST", "/api/owner/products", body)))) {
      await done(`Saved. ${body.name} costs ${sizes.length ? fromDrafts(sizes).map((s) => `${s.name} ${rupee(s.price)}`).join(", ") : rupee(Number(f.price))}.`);
      nav.back();
    }
  };
  const remove = async () => {
    setAskDelete(false);
    if (await run(() => call("DELETE", `/api/owner/products/${item!.id}`))) {
      await done(`${item!.name} is removed.`);
      nav.back();
    }
  };
  const copy = (r: ReadyItem) => {
    setF((x) => ({ ...x, name: r.name, unit: r.unit }));
    setPicked(r.icon);
  };
  return (
    <Page
      title={item ? "Edit item" : "Add an item"}
      back
      footer={
        <>
          {missing.length > 0 && <T small muted center>Still needed: {missing.join(", ")}</T>}
          <Button big label={item ? "Save item" : "Add item"} disabled={missing.length > 0} onPress={save} />
        </>
      }
    >
      <ErrorText text={error} />
      {!item && !restaurant && <Button kind="plain" label="📋 Copy from common products" onPress={() => nav.open(<ReadyList onPick={copy} />)} />}
      <Field label="Name" placeholder={restaurant ? "Chicken biryani" : medical ? "Cough syrup" : "Tomato"} value={f.name} onChangeText={set("name")} maxLength={80} />
      <PhotoBox
        title="Photo (optional)"
        hint="Customers see it instead of the picture below."
        uri={photo.uri}
        icon={icon}
        onPick={async (p) => {
          const r = await call<{ photo: string }>("POST", "/api/owner/photos", { data: p.data });
          setPhoto({ id: r.photo, uri: p.uri });
        }}
        onRemove={photo.id ? async () => setPhoto({ id: "", uri: undefined }) : undefined}
      />
      <EmojiPicker value={icon} productName={f.name} onPick={setPicked} />
      <Field label="Section" placeholder="Where it is listed in your shop" value={f.section} onChangeText={set("section")} maxLength={40} />
      {sections.length > 0 && <Chips value={f.section} onChange={set("section")} options={sections.map((x) => ({ key: x, label: x }))} />}
      {!sizes.length && <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="Size" placeholder={restaurant ? "1 plate" : "1 kg"} value={f.unit} onChangeText={set("unit")} maxLength={30} /></View>
        <View style={{ flex: 1 }}><Field label="Price ₹" inputMode="numeric" value={f.price} onChangeText={(v) => set("price")(digits(v))} /></View>
        {!restaurant && <View style={{ flex: 1 }}><Field label="MRP ₹" inputMode="numeric" value={f.mrp} onChangeText={(v) => set("mrp")(digits(v))} /></View>}
      </Row>}
      {!medical && (
        <OptionRows what="Size" title="Sizes" hint={restaurant ? "Half, full, family pack: each with its own price. Leave it empty when there is only one." : "Only when the customer picks a size and all sizes share one stock count."} example={restaurant ? "Half" : "500 g"} list={sizes} max={10} facts={restaurant} onChange={setSizes} />
      )}
      {restaurant && (
        <>
          <T small bold>Veg or non-veg?</T>
          <Chips value={veg} onChange={setVeg} options={[{ key: "yes", label: "🟢 Veg" }, { key: "no", label: "🔴 Non-veg" }]} />
          <Card>
            <T bold>Daily tiffin</T>
            <T small muted>Tick it and customers can order this dish for every day, for a week or a month. You get each day's orders the evening before, and see the coming days under More.</T>
            {(["lunch", "dinner"] as const).map((m) => (
              <Row key={m} style={{ justifyContent: "space-between" }}>
                <T style={{ flex: 1 }}>{m === "lunch" ? "Lunch, 12 – 2 PM" : "Dinner, 7 – 9 PM"}</T>
                <OnOff label={m === "lunch" ? "Daily lunch" : "Daily dinner"} value={tiffin.includes(m)} onChange={(on) => setTiffin((l) => (on ? [...l, m] : l.filter((x) => x !== m)))} />
              </Row>
            ))}
          </Card>
        </>
      )}
      {medical && (
        <>
          <T small bold>Does it need a doctor's prescription?</T>
          <Chips value={rx} onChange={setRx} options={[{ key: "no", label: "No" }, { key: "yes", label: "Yes" }]} />
          {rx === "yes" && <Note tone="warn">Medicines that need a prescription are not sold online, so customers won't see it.</Note>}
        </>
      )}
      {!medical && <OptionRows what="Add-on" title="Add-ons" hint="Extras the customer can add, such as raita. The price is added to the item." example={restaurant ? "Raita" : "Gift wrap"} list={addons.filter((a) => !isHealthy(a))} max={16 - addons.filter(isHealthy).length} veg={restaurant} onChange={(l) => setAddons([...l, ...addons.filter(isHealthy)])} />}
      {restaurant && (
        <>
          <HealthyRows list={addons} max={16} onChange={setAddons} />
          <Card>
            <T bold>Food facts (optional)</T>
            <T small muted>{sizes.length ? "Type calories and protein beside each size above." : "For one serving."} Leave empty what you don't know. Customers then see nothing, never a guess.</T>
            {!sizes.length && <FactFields value={facts} of="One serving" onChange={(change) => setFacts((x) => ({ ...x, ...change }))} />}
            {veg !== "no" && (
              <>
                <T small bold>Jain (no onion, garlic, potato or other roots)</T>
                <Chips value={jain} onChange={setJain} options={[{ key: "", label: "Not known" }, { key: "yes", label: "Yes" }, { key: "no", label: "No" }]} />
              </>
            )}
            <T small bold>Peanuts</T>
            <Chips value={peanuts} onChange={setPeanuts} options={[{ key: "", label: "Not known" }, { key: "contains", label: "Contains" }, { key: "may", label: "May contain" }, { key: "none", label: "None" }]} />
          </Card>
        </>
      )}
      {medical && rx !== "yes" && <T small muted>The Pakkinti Basket admin approves each item before customers see it. A new name, size, photo or description needs approval again. A new price or stock doesn't.</T>}
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T bold>Count the stock</T>
            <T small muted>{counted ? "Each order takes away from the count." : "Customers can order it until you mark it sold out."}</T>
          </View>
          <OnOff label="Count the stock" value={counted} onChange={setCounted} />
        </Row>
        {counted ? (
          <Field label="In stock now" placeholder="How many?" inputMode="numeric" value={stock} onChangeText={(v) => setStock(digits(v).slice(0, 5))} />
        ) : (
          <Row style={{ justifyContent: "space-between" }}>
            <T bold color={available ? c.greenDark : c.red}>{available ? "Available" : "Sold out"}</T>
            <OnOff label="Available" value={available} onChange={setAvailable} />
          </Row>
        )}
      </Card>
      <Field label="About it (optional)" multiline value={f.description} onChangeText={set("description")} maxLength={300} />
      {item && <Button kind="danger" label="Remove this item" onPress={() => setAskDelete(true)} />}
      <Sheet title={`Remove ${item?.name ?? ""}?`} open={askDelete} onClose={() => setAskDelete(false)}>
        <T>Customers won't see it any more. Orders you already have stay.</T>
        <Button kind="danger" label="Yes, remove it" onPress={remove} />
      </Sheet>
    </Page>
  );
}

function ReadyList({ onPick }: { onPick: (r: ReadyItem) => void }) {
  const nav = useNav();
  const [q, setQ] = useState("");
  const search = useSettled(q.trim());
  const { data, error } = useLoad<{ items: ReadyItem[]; total: number }>(`/api/owner/ready-list?limit=60${search ? `&q=${encodeURIComponent(search)}` : ""}`);
  return (
    <Page title="Common products" back top={<Field placeholder="Search: tomato, rice, soap" value={q} onChangeText={setQ} autoCorrect={false} />}>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data?.items.length === 0 && <Empty icon="🔍" text="Not in this list. Go back and type it in yourself." />}
      {data?.items.map((r, i) => (
        <Card
          key={i}
          label={`Copy ${r.name}, ${r.unit}`}
          onPress={() => {
            onPick(r);
            nav.back();
          }}
        >
          <Row>
            <T size={28}>{r.icon}</T>
            <View style={{ flex: 1 }}>
              <T bold>{r.name}</T>
              <T small muted>{r.unit}</T>
            </View>
          </Row>
        </Card>
      ))}
    </Page>
  );
}
