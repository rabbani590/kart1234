// End-to-end check of ready boxes and Kids corner. Start the app first (demo logins), then:
//   npm run test:boxes [http://localhost:3000]
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;
function session() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie?.() ?? []) cookie = [cookie, c.split(";")[0]].filter(Boolean).join("; ");
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const admin = session();
const anon = session();
let r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
check("admin logs in", r.status === 200, r.data);
const make = async (name) => (await admin("POST", "/api/admin/products", { name, brand: "Test", category: "snacks", subcategory: "Chips", unit: "1 pc", price: 20, mrp: 25, stock: 9 })).data.product;
const [banana, biscuit, pencil] = [await make("Box Banana"), await make("Box Biscuit"), await make("Box Pencil")];

r = await anon("GET", "/api/admin/boxes");
check("the admin's list needs the admin login", r.status === 401);
r = await anon("PATCH", "/api/admin/boxes", { kind: "kids", boxes: [] });
check("a visitor can't change boxes", r.status === 401);

const patch = (body) => admin("PATCH", "/api/admin/boxes", body);
const good = { name: "Monday box", nameTe: "సోమవారం బాక్స్", icon: "🍱", on: true, items: [{ id: banana.id, qty: 2 }, { id: biscuit.id, qty: 1 }] };
r = await patch({ kind: "kids", boxes: [good, { ...good, name: "Hidden box", on: false }] });
check("boxes are saved with their own ids", r.status === 200 && r.data.kids.length === 2 && r.data.kids[0].id !== r.data.kids[1].id, r.data);
const saved = r.data.kids;
r = await anon("GET", "/api/boxes");
check("customers see only the box that is on", r.data.kids.length === 1 && r.data.kids[0].nameTe === good.nameTe && !("on" in r.data.kids[0]) && r.data.gym.length === 0, r.data);

for (const [name, body, code] of [
  ["an unknown kind", { kind: "toys", boxes: [] }, "bad_field"],
  ["a box without a name", { kind: "kids", boxes: [{ ...good, name: "" }] }, "missing_field"],
  ["an empty box", { kind: "kids", boxes: [{ ...good, items: [] }] }, "empty_box"],
  ["a product that isn't sold", { kind: "kids", boxes: [{ ...good, items: [{ id: 999999, qty: 1 }] }] }, "unknown_product"],
  ["the same product twice", { kind: "kids", boxes: [{ ...good, items: [{ id: banana.id, qty: 1 }, { id: banana.id, qty: 1 }] }] }, "bad_field"],
  ["zero of a product", { kind: "kids", boxes: [{ ...good, items: [{ id: banana.id, qty: 0 }] }] }, "bad_field"],
  ["nothing to save", {}, "missing_field"],
  ["a broken picture list", { kidsLists: { snacks: ["x"] } }, "bad_field"],
]) {
  r = await patch(body);
  check(`${name} is refused`, r.status === 400 && r.data.error.code === code, r);
}
r = await anon("GET", "/api/boxes");
check("refused changes left the boxes alone", r.data.kids.length === 1, r.data);

r = await patch({ kind: "gym", boxes: [{ ...good, name: "Gym" }] });
check("another kind is kept apart", r.data.gym.length === 1 && r.data.kids.length === 2, r.data);
r = await patch({ kidsLists: { stationery: [pencil.id, pencil.id] } });
check("picture lists are saved once each, boxes stay", r.status === 200 && r.data.kidsLists.stationery.length === 1 && r.data.kidsLists.snacks.length === 0 && r.data.kids.length === 2, r.data);
r = await anon("GET", "/api/app/config?platform=android&version=1.0.0");
check("the phone app gets the same", r.data.boxes.kids.length === 1 && r.data.boxes.kidsLists.stationery[0] === pencil.id, r.data.boxes);

r = await admin("GET", "/api/admin/changes?q=monday+box");
check("the change log has the new box", r.data.changes.some((c) => c.what === "Snack box: Monday box" && c.fields.some((f) => f.field === "items" && f.to.includes("2 x Box Banana"))), r.data);

await admin("DELETE", `/api/admin/products/${banana.id}`);
await admin("DELETE", `/api/admin/products/${pencil.id}`);
r = await anon("GET", "/api/boxes");
check("a box with a removed product is hidden, and so is the removed picture", r.data.kids.length === 0 && r.data.kidsLists.stationery.length === 0, r.data);
r = await patch({ kind: "kids", boxes: saved.map((b) => (b.id === saved[0].id ? { ...b, items: [{ id: biscuit.id, qty: 1 }] } : b)) });
check("the admin can still save it, and fix it", r.status === 200 && r.data.kids[0].id === saved[0].id, r.data);
r = await anon("GET", "/api/boxes");
check("then customers see it again", r.data.kids.length === 1 && r.data.kids[0].items.length === 1, r.data);

await patch({ kind: "kids", boxes: [] });
await patch({ kind: "gym", boxes: [] });
r = await patch({ kidsLists: { snacks: [], stationery: [] } });
check("everything can be emptied", r.data.kids.length === 0 && r.data.gym.length === 0, r.data);
await admin("DELETE", `/api/admin/products/${biscuit.id}`);
console.log(`\n${passed} checks passed.`);
