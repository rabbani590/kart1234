import { useEffect, useState } from "react";
import { View } from "react-native";
import { suggestEmojis } from "../emoji/emoji-library";
import { rupee } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Chips, Empty, ErrorText, Field, Loading, Note, Page, Pill, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { EmojiPicker } from "./EmojiPicker";
import type { Category, Product } from "./types";

const LOW = 5; // same as the server's low-stock line
const PAGE = 40;
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 6);

/** The text once typing pauses, so each letter isn't its own request. */
export function useSettled(text: string) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), 300);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

export function Stock() {
  const nav = useNav();
  const { branch } = useSession().session!;
  const [q, setQ] = useState("");
  const [show, setShow] = useState("low");
  const [limit, setLimit] = useState(PAGE);
  const [edit, setEdit] = useState<Product | null>(null);
  const [saved, setSaved] = useState(""); // the product may leave the list after a change, so say it worked
  const search = useSettled(q.trim());
  const categories = useLoad<{ categories: Category[] }>("/api/categories").data?.categories ?? [];
  // A search looks through everything, whatever filter is on.
  const filter = search ? `&q=${encodeURIComponent(search)}` : show === "low" ? "&lowStock=1" : show === "all" ? "" : `&category=${show}`;
  const { data, error, reload } = useLoad<{ items: Product[]; total: number }>(`/api/owner/products?limit=${limit}${filter}`, 60_000);

  return (
    <Page
      title="Stock"
      onRefresh={reload}
      right={!branch && <Button kind="plain" label="+ Product" onPress={() => nav.open(<AddProduct categories={categories} onAdded={reload} />)} style={{ minHeight: 36 }} />}
      top={
        <>
              <Field placeholder="Search products" value={q} onChangeText={setQ} autoCorrect={false} />
              {!search && (
                <Chips
                  value={show}
                  onChange={(k) => {
                    setShow(k);
                    setLimit(PAGE);
                  }}
                  options={[{ key: "low", label: "⚠️ Low stock" }, { key: "all", label: "All" }, ...categories.map((x) => ({ key: x.slug, label: `${x.icon} ${x.name}` }))]}
                />
              )}
        </>
      }
    >
      <ErrorText text={error} />
      {saved ? <Note>{saved}</Note> : null}
      {!data && !error && <Loading />}
      {data && <T small muted>{data.total} products</T>}
      {data?.items.length === 0 && <Empty icon="📦" text={search ? "No product with that name." : "Nothing is running low."} />}
      {data?.items.map((p) => (
        <Card key={p.id} label={`${p.name}, ${p.stock} in stock`} onPress={() => {
            setSaved("");
            setEdit(p);
          }}>
          <Row>
            <T size={28}>{p.icon}</T>
            <View style={{ flex: 1 }}>
              <T bold>{p.name}</T>
              <T small muted>{p.unit} · {rupee(p.price)}{p.mrp > p.price ? ` (MRP ${rupee(p.mrp)})` : ""}</T>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Pill text={p.stock <= 0 ? "Out of stock" : `${p.stock} left`} tone={p.stock <= 0 ? "bad" : p.stock <= LOW ? "warn" : "good"} />
            </View>
          </Row>
        </Card>
      ))}
      {data && data.total > data.items.length && limit < 200 && <Button kind="plain" label="Show more" onPress={() => setLimit(Math.min(200, limit + PAGE))} />}
      <Sheet title={edit ? `${edit.icon} ${edit.name} · ${edit.unit}` : ""} open={!!edit} onClose={() => setEdit(null)}>
        {edit && (
          <EditProduct
            key={edit.id}
            p={edit}
            done={async (message) => {
              setSaved(message);
              await reload();
              setEdit(null);
            }}
          />
        )}
      </Sheet>
    </Page>
  );
}

function EditProduct({ p, done }: { p: Product; done: (message: string) => Promise<void> }) {
  const { call, session } = useSession();
  const { error, run } = useAction();
  const [add, setAdd] = useState("");
  const [count, setCount] = useState("");
  const [price, setPrice] = useState(String(p.price));
  const [mrp, setMrp] = useState(String(p.mrp));
  const save = async (fn: () => Promise<string>) => {
    let message = "";
    if (await run(async () => void (message = await fn()))) await done(message);
  };
  const stock = (change: object) =>
    save(async () => {
      const r = await call<{ stock: { stock: number }[] }>("POST", "/api/owner/stock", { items: [{ productId: p.id, ...change }] });
      return `Saved. ${p.name} (${p.unit}): ${r.stock[0].stock} in stock now.`;
    });
  return (
    <>
      <ErrorText text={error} />
      <T>In stock now: <T bold>{p.stock}</T></T>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="New stock arrived" placeholder="How many?" inputMode="numeric" value={add} onChangeText={(v) => setAdd(digits(v))} /></View>
        <Button label="Add" disabled={!Number(add)} onPress={() => stock({ add: Number(add) })} />
      </Row>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Field label="Or set it after counting the shelf" placeholder={String(p.stock)} inputMode="numeric" value={count} onChangeText={(v) => setCount(digits(v))} /></View>
        <Button kind="plain" label="Set" disabled={count === ""} onPress={() => stock({ qty: Number(count) })} />
      </Row>
      {session!.branch ? (
        <T small muted>The Pakkinti Basket admin sets the prices.</T>
      ) : (
        <>
      <View style={{ height: 1, backgroundColor: c.line }} />
      <Row>
        <View style={{ flex: 1 }}><Field label="Price ₹" inputMode="numeric" value={price} onChangeText={(v) => setPrice(digits(v))} /></View>
        <View style={{ flex: 1 }}><Field label="MRP ₹" inputMode="numeric" value={mrp} onChangeText={(v) => setMrp(digits(v))} /></View>
      </Row>
      <Button
        label="Save price"
        disabled={!Number(price) || !Number(mrp) || (Number(price) === p.price && Number(mrp) === p.mrp)}
        onPress={() =>
              save(async () => {
                await call("PATCH", `/api/owner/products/${p.id}`, { price: Number(price), mrp: Number(mrp) });
                return `Saved. ${p.name} (${p.unit}) now costs ${rupee(Number(price))}.`;
              })
            }
      />
      <View style={{ height: 1, backgroundColor: c.line }} />
      <EmojiPicker
        value={p.icon}
        productName={p.name}
        onPick={(icon) =>
          void save(async () => {
            await call("PATCH", `/api/owner/products/${p.id}`, { icon });
            return `Saved. ${p.name} (${p.unit}) now shows ${icon}.`;
          })
        }
      />
        </>
      )}
    </>
  );
}

function AddProduct({ categories, onAdded }: { categories: Category[]; onAdded: () => Promise<void> }) {
  const { call } = useSession();
  const nav = useNav();
  const { error, run } = useAction();
  const [f, setF] = useState({ name: "", brand: "", unit: "", price: "", mrp: "", stock: "", category: "", subcategory: "" });
  const [picked, setPicked] = useState(""); // the emoji follows the name until one is chosen
  const icon = picked || (suggestEmojis(f.name, 1)[0] ?? "🛒");
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const subs = categories.find((x) => x.slug === f.category)?.subcategories ?? [];
  const ready = f.name.trim() && f.brand.trim() && f.unit.trim() && Number(f.price) && f.category && f.subcategory;
  const save = async () => {
    const body = { ...f, icon, price: Number(f.price), mrp: Number(f.mrp || f.price), stock: Number(f.stock || 0) };
    if (await run(() => call("POST", "/api/owner/products", body))) {
      await onAdded();
      nav.back();
    }
  };
  return (
    <Page title="Add a product" back footer={<Button big label="Add product" disabled={!ready} onPress={save} />}>
      <ErrorText text={error} />
      <Field label="Name" placeholder="Sona Masoori Rice" value={f.name} onChangeText={set("name")} maxLength={80} />
      <EmojiPicker value={icon} productName={f.name} onPick={setPicked} />
      <Field label="Brand" placeholder="Pakkinti Fresh" value={f.brand} onChangeText={set("brand")} maxLength={60} />
      <Field label="Pack size" placeholder="1 kg" value={f.unit} onChangeText={set("unit")} maxLength={30} />
      <Row>
        <View style={{ flex: 1 }}><Field label="Price ₹" inputMode="numeric" value={f.price} onChangeText={(v) => set("price")(digits(v))} /></View>
        <View style={{ flex: 1 }}><Field label="MRP ₹" inputMode="numeric" value={f.mrp} onChangeText={(v) => set("mrp")(digits(v))} /></View>
        <View style={{ flex: 1 }}><Field label="Stock" inputMode="numeric" value={f.stock} onChangeText={(v) => set("stock")(digits(v))} /></View>
      </Row>
      <T small bold>Category</T>
      <Chips value={f.category} onChange={(k) => setF((x) => ({ ...x, category: k, subcategory: "" }))} options={categories.map((x) => ({ key: x.slug, label: `${x.icon} ${x.name}` }))} />
      {subs.length > 0 && (
        <>
          <T small bold>Kind</T>
          <Chips value={f.subcategory} onChange={set("subcategory")} options={subs.map((x) => ({ key: x, label: x }))} />
        </>
      )}
    </Page>
  );
}
