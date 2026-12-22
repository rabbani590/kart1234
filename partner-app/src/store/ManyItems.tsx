// Many items at once: a typed or pasted menu, an Excel or CSV file, and a quick list to change prices.
import { useState } from "react";
import { View } from "react-native";
import { rupee } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { pickSheet, saveSheet } from "../sheet-file";
import { Button, Card, Chips, Empty, ErrorText, Field, Loading, Note, Page, Pill, Row, T, useAction, type Tone } from "../ui";
import { useLoad } from "../usePoll";
import { useSettled } from "./Stock";
import type { Product, ShopItem } from "./types";

type BulkRow = { row: number; action: "add" | "update" | "same" | "error"; name: string; unit: string; section?: string; price?: number; was?: number; veg?: boolean; sizes?: string; addons?: string; error?: string };
type Answer = { added: number; updated: number; same: number; errors: number; rows: BulkRow[] };
type Source = { text: string } | { file: string; name: string };

const LABEL: Record<BulkRow["action"], [string, Tone]> = { add: ["New", "good"], update: ["Change", "warn"], same: ["No change", "quiet"], error: ["Skipped", "bad"] };
const SHOWN = 100;
const count = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;
const savedText = (a: Answer) => `Saved. ${a.added} added, ${a.updated} changed${a.errors ? `, ${a.errors} skipped` : ""}.`;

export function AddMany({ done }: { done: (message: string) => Promise<void> }) {
  const { call, session } = useSession();
  const nav = useNav();
  const { error, run } = useAction();
  const [text, setText] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const restaurant = session!.kind === "restaurant";
  const medical = session!.kind === "medical";

  const send = (from: Source, dryRun: boolean) =>
    call<Answer>("POST", "/api/owner/products/bulk", { ...("file" in from ? { file: from.file } : { text: from.text }), dryRun, ...(medical ? { rx: false } : {}) });
  const check = (from: Source) =>
    run(async () => {
      setAnswer(await send(from, true));
      setSource(from);
    });
  const save = () =>
    run(async () => {
      await done(savedText(await send(source!, false)));
      nav.back();
    });

  if (answer) {
    const todo = answer.added + answer.updated;
    const rows = [...answer.rows].sort((a, b) => Number(b.action === "error") - Number(a.action === "error"));
    return (
      <Page
        title="Check the list"
        back
        footer={
          <>
            <Button big label={todo ? `Save ${count(todo)}` : "Nothing to save"} disabled={!todo} onPress={save} />
            <Button kind="plain" label="Change the list" onPress={() => setAnswer(null)} />
          </>
        }
      >
        <ErrorText text={error} />
        <T bold>{answer.added} new, {answer.updated} to change, {answer.same} the same</T>
        {answer.errors > 0 && <Note tone="warn">{count(answer.errors)} with a mistake. They are skipped, the others are saved.</Note>}
        <Card>
          {rows.slice(0, SHOWN).map((r) => (
            <Row key={r.row} style={{ alignItems: "flex-start" }}>
              <View style={{ width: 84 }}><Pill text={LABEL[r.action][0]} tone={LABEL[r.action][1]} /></View>
              <View style={{ flex: 1 }}>
                <T bold>{r.name || `Row ${r.row}`}</T>
                <T small muted>{[r.unit, r.section, r.veg === undefined ? "" : r.veg ? "🟢 Veg" : "🔴 Non-veg"].filter(Boolean).join(" · ")}</T>
                {r.sizes ? <T small muted>Sizes: {r.sizes}</T> : null}
                {r.addons ? <T small muted>Add-ons: {r.addons}</T> : null}
                {r.error ? <T small bold color="#B3261E">Row {r.row}: {r.error}</T> : null}
              </View>
              {r.price !== undefined && (
                <View style={{ alignItems: "flex-end" }}>
                  <T bold>{rupee(r.price)}</T>
                  {r.was !== undefined && <T small muted>was {rupee(r.was)}</T>}
                </View>
              )}
            </Row>
          ))}
          {rows.length > SHOWN && <T small muted center>and {rows.length - SHOWN} more</T>}
        </Card>
      </Page>
    );
  }
  return (
    <Page title="Add many items" back footer={<Button big label="Check the list" disabled={!text.trim()} onPress={() => check({ text })} />}>
      <ErrorText text={error} />
      <Field
        label="Type or paste the list, one item on each line"
        multiline
        autoCorrect={false}
        style={{ minHeight: 200 }}
        value={text}
        onChangeText={setText}
        placeholder={restaurant ? "Biryani:\nChicken biryani half 120 full 220\nVeg biryani 140\n\nTiffins:\nIdli (4 pcs) 40" : medical ? "Balm 10 g 40\nCotton 50 g 35" : "Tomato 1 kg 40\nOnion 1 kg 35"}
      />
      <T small muted>Nothing is saved yet. You see the list first, with anything that needs correcting.</T>
      {medical && <T small muted>Put only items here that are sold without a prescription.</T>}
      <Card>
        <T bold>Have it in Excel?</T>
        <T small muted>Excel (.xlsx) and CSV files work. The first row needs the column names, such as Name, Size and Price.</T>
        <Button
          kind="plain"
          label="Choose a file"
          onPress={() =>
            run(async () => {
              const file = await pickSheet();
              if (!file) return;
              const from = { file: file.base64, name: file.name };
              setAnswer(await send(from, true));
              setSource(from);
            })
          }
        />
        <T small muted>To change many items, get your list as a sheet, edit it in Excel and choose it here.</T>
        <Button
          kind="plain"
          label="Get my list as a sheet"
          onPress={() =>
            run(async () => {
              const r = await call<{ name: string; csv: string }>("GET", "/api/owner/products/export");
              await saveSheet(r.name, r.csv);
            })
          }
        />
      </Card>
    </Page>
  );
}

const PAGE = 100;
const MAX = 200; // the most the server sends at once
type Priced = Product & Pick<ShopItem, "sizes">;

/** Today's prices in one go, for example vegetables in the morning. */
export function ChangePrices({ groups, param, done }: { groups: { key: string; label: string }[]; param: "section" | "category"; done: (message: string) => Promise<void> }) {
  const { call } = useSession();
  const nav = useNav();
  const { error, setError, run } = useAction();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [was, setWas] = useState<Record<number, Priced>>({}); // items typed in, also after another group is shown
  const search = useSettled(q.trim());
  const filter = search ? `&q=${encodeURIComponent(search)}` : group ? `&${param}=${encodeURIComponent(group)}` : "";
  const { data, error: loadError } = useLoad<{ items: Priced[]; total: number }>(`/api/owner/products?limit=${limit}${filter}`);
  const changes = Object.entries(typed).flatMap(([id, v]) => (Number(v) && Number(v) !== was[Number(id)]?.price ? [{ id: Number(id), price: Number(v) }] : []));

  const save = () =>
    run(async () => {
      const r = await call<Answer>("POST", "/api/owner/products/bulk", { items: changes });
      const wrong = r.rows.filter((x) => x.action === "error");
      await done(savedText(r));
      if (!wrong.length) return nav.back();
      // Keep only the ones that were refused, to correct them here.
      const left = new Set(wrong.map((x) => changes[x.row - 1]?.id));
      setTyped((t) => Object.fromEntries(Object.entries(t).filter(([id]) => left.has(Number(id)))));
      setError(wrong.map((x) => `${x.name}: ${x.error}`).join("\n"));
    });
  return (
    <Page
      title="Change prices"
      back
      footer={<Button big label={changes.length ? `Save ${changes.length} ${changes.length === 1 ? "price" : "prices"}` : "Type the new prices"} disabled={!changes.length} onPress={save} />}
      top={
        <>
          <Field placeholder="Search" value={q} onChangeText={setQ} autoCorrect={false} />
          {!search && groups.length > 1 && <Chips value={group} onChange={(k) => { setGroup(k); setLimit(PAGE); }} options={[{ key: "", label: "All" }, ...groups]} />}
        </>
      }
    >
      <ErrorText text={error || loadError} />
      {!data && !loadError && <Loading />}
      {data?.items.length === 0 && <Empty icon="🔍" text="Nothing here." />}
      {data && data.items.length > 0 && (
        <Card>
          {data.items.map((p) => (
            <Row key={p.id}>
              <T size={24}>{p.icon}</T>
              <View style={{ flex: 1 }}>
                <T bold>{p.name}</T>
                <T small muted>{p.sizes?.length ? p.sizes.map((s) => `${s.name} ${rupee(s.price)}`).join(" · ") : `${p.unit} · now ${rupee(p.price)}`}</T>
              </View>
              {p.sizes?.length ? (
                <T small muted>In Edit</T>
              ) : (
                <View style={{ width: 92 }}>
                  <Field
                    accessibilityLabel={`New price of ${p.name}, ${p.unit}`}
                    placeholder={`₹${p.price}`}
                    inputMode="numeric"
                    value={typed[p.id] ?? ""}
                    onChangeText={(v) => {
                      setWas((w) => ({ ...w, [p.id]: p }));
                      setTyped((t) => ({ ...t, [p.id]: v.replace(/\D/g, "").slice(0, 6) }));
                    }}
                  />
                </View>
              )}
            </Row>
          ))}
        </Card>
      )}
      {data && data.total > data.items.length && (limit < MAX ? <Button kind="plain" label="Show more" onPress={() => setLimit(MAX)} /> : <T small muted center>Search to find the rest.</T>)}
    </Page>
  );
}
